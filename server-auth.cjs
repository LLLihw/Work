/**
 * 登录会话 + 配置保存 API（server.cjs 与 vite.config.js 共用）
 *
 * - POST /api/login     校验 users，签发 HMAC 会话 token
 * - GET  /api/verify    验签 + 滑动续签
 * - POST /api/logout    无状态退出
 * - POST /api/password  修改密码
 * - POST /api/config    保存完整配置（需 sysadmin，保留 users）
 * - GET  /config.json   下发配置（需登录，去掉 users）
 * - GET  /public-config.json  登录页公开品牌信息
 *
 * 会话签名密钥首次启动生成并持久化到 .session-secret；密码使用与前端一致的 AES-256-CBC。
 */
const crypto = require('crypto')
const fs = require('fs')
const path = require('path')

// 与 src/api/index.js 中 AES_KEY_HEX 保持一致
const AES_KEY = Buffer.from('4f2a8c1e6d3b7f9a5e0c4d8f2b6a1e3c7f5b9d0a4e8c2f6b1a5d9e3c7f0b4a8d', 'hex')
const DEFAULT_SESSION_MINUTES = 120
const MIN_SESSION_MINUTES = 30
const MAX_BODY_BYTES = 8 * 1024 * 1024

function base64Url(input) {
  return Buffer.from(input).toString('base64url')
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a))
  const bb = Buffer.from(String(b))
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb)
}

function aesDecrypt(text) {
  try {
    const buf = Buffer.from(String(text || ''), 'base64')
    if (buf.length < 17) return ''
    const iv = buf.subarray(0, 16)
    const data = buf.subarray(16)
    const decipher = crypto.createDecipheriv('aes-256-cbc', AES_KEY, iv)
    return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8')
  } catch (_) {
    return ''
  }
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = ''
    let size = 0
    let done = false
    const fail = (msg, code = 400) => {
      if (done) return
      done = true
      const err = new Error(msg)
      err.statusCode = code
      reject(err)
    }
    req.on('data', chunk => {
      size += chunk.length
      if (size > MAX_BODY_BYTES) {
        fail('请求体过大', 413)
        req.destroy()
        return
      }
      raw += chunk
    })
    req.on('end', () => {
      if (done) return
      done = true
      if (!raw) return resolve({})
      try {
        resolve(JSON.parse(raw))
      } catch (_) {
        reject(new Error('JSON 格式错误'))
      }
    })
    req.on('error', err => fail(err.message || '读取请求失败'))
  })
}

function sendJson(res, status, data) {
  if (res.headersSent) {
    try { res.end() } catch (_) {}
    return
  }
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  res.end(JSON.stringify(data))
}

function createConfigApi(options) {
  const readConfig = options.readConfig
  const writeConfig = options.writeConfig
  const secretPath = typeof options.secretPath === 'function'
    ? options.secretPath
    : () => options.secretPath

  let cachedSecret = null

  function getSecret() {
    if (cachedSecret) return cachedSecret
    const file = secretPath()
    try {
      if (file && fs.existsSync(file)) {
        const saved = fs.readFileSync(file, 'utf8').trim()
        if (saved) {
          cachedSecret = saved
          return cachedSecret
        }
      }
    } catch (_) {}
    const generated = crypto.randomBytes(32).toString('hex')
    try {
      if (file) {
        fs.mkdirSync(path.dirname(file), { recursive: true })
        fs.writeFileSync(file, generated, { mode: 0o600 })
      }
    } catch (e) {
      console.warn('[auth] 会话密钥写入失败，本次会话密钥仅保存在内存:', e.message)
    }
    cachedSecret = generated
    return cachedSecret
  }

  function loadConfig() {
    try {
      const cfg = readConfig()
      return cfg && typeof cfg === 'object' ? cfg : {}
    } catch (e) {
      console.warn('[config] 读取失败:', e.message)
      return {}
    }
  }

  function sessionTtlMs(cfg) {
    const n = Number(cfg && cfg.sessionTimeoutMinutes)
    const minutes = Number.isFinite(n) && n >= MIN_SESSION_MINUTES ? n : DEFAULT_SESSION_MINUTES
    return minutes * 60 * 1000
  }

  function signToken(payload) {
    const body = base64Url(JSON.stringify(payload))
    const sig = crypto.createHmac('sha256', getSecret()).update(body).digest('base64url')
    return body + '.' + sig
  }

  function verifyToken(token) {
    if (!token) return null
    const parts = String(token).split('.')
    if (parts.length !== 2) return null
    const [body, sig] = parts
    const expected = crypto.createHmac('sha256', getSecret()).update(body).digest('base64url')
    if (!safeEqual(sig, expected)) return null
    try {
      const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'))
      if (!payload || typeof payload.expiresAt !== 'number' || payload.expiresAt <= Date.now()) return null
      return payload
    } catch (_) {
      return null
    }
  }

  function authSession(req) {
    const header = (req.headers && req.headers.authorization) || ''
    const m = /^Bearer\s+(.+)$/i.exec(header)
    if (!m) return null
    return verifyToken(m[1].trim())
  }

  function issueSession(cfg, username, role) {
    const expiresAt = Date.now() + sessionTtlMs(cfg)
    const normalizedRole = role || 'admin'
    const token = signToken({ username, role: normalizedRole, expiresAt })
    return { token, expiresAt, user: { username, role: normalizedRole } }
  }

  async function route(req, res, urlPath) {
    // 公开品牌信息（登录页使用）
    if (urlPath === '/public-config.json') {
      if (req.method !== 'GET') return sendJson(res, 405, { code: 1, msg: '方法不允许' })
      const cfg = loadConfig()
      return sendJson(res, 200, { brand: cfg.brand || null, building: cfg.building || null, title: cfg.title || null })
    }

    // 运行配置（需登录，去掉 users）
    if (urlPath === '/config.json') {
      if (req.method !== 'GET') return sendJson(res, 405, { code: 1, msg: '方法不允许' })
      if (!authSession(req)) return sendJson(res, 401, { code: 1, msg: '未登录' })
      const cfg = loadConfig()
      delete cfg.users
      return sendJson(res, 200, cfg)
    }

    if (urlPath === '/api/login') {
      if (req.method !== 'POST') return sendJson(res, 405, { code: 1, msg: '方法不允许' })
      const body = await readJsonBody(req)
      const cfg = loadConfig()
      const users = cfg.users && typeof cfg.users === 'object' ? cfg.users : {}
      const username = String(body.username || '').trim()
      const user = users[username]
      const password = aesDecrypt(body.password)
      if (!user || !password || String(user.password) !== password) {
        return sendJson(res, 200, { code: 1, msg: '用户名或密码错误' })
      }
      if (user.disabled) return sendJson(res, 200, { code: 1, msg: '该用户已禁用' })
      const session = issueSession(cfg, username, user.role)
      return sendJson(res, 200, { code: 0, ...session })
    }

    if (urlPath === '/api/logout') {
      if (req.method !== 'POST') return sendJson(res, 405, { code: 1, msg: '方法不允许' })
      return sendJson(res, 200, { code: 0 })
    }

    if (urlPath === '/api/verify') {
      if (req.method !== 'GET') return sendJson(res, 405, { code: 1, msg: '方法不允许' })
      const sess = authSession(req)
      if (!sess) return sendJson(res, 401, { code: 1, msg: '登录已失效，请重新登录' })
      const cfg = loadConfig()
      const user = cfg.users && cfg.users[sess.username]
      const role = user ? (user.role || 'admin') : (sess.role || 'admin')
      const session = issueSession(cfg, sess.username, role)
      return sendJson(res, 200, { code: 0, ...session })
    }

    if (urlPath === '/api/password') {
      if (req.method !== 'POST') return sendJson(res, 405, { code: 1, msg: '方法不允许' })
      const body = await readJsonBody(req)
      const sess = authSession(req)
      if (!sess || (sess.username !== body.username && sess.role !== 'sysadmin')) {
        return sendJson(res, 401, { code: 1, msg: '未授权' })
      }
      const cfg = loadConfig()
      const users = cfg.users && typeof cfg.users === 'object' ? cfg.users : {}
      const user = users[body.username]
      if (!user) return sendJson(res, 200, { code: 1, msg: '用户不存在' })
      if (String(user.password) !== aesDecrypt(body.oldPwd)) {
        return sendJson(res, 200, { code: 1, msg: '原密码错误' })
      }
      const newPwd = aesDecrypt(body.newPwd)
      if (!newPwd || newPwd.length < 4) return sendJson(res, 200, { code: 1, msg: '新密码至少4位' })
      user.password = newPwd
      cfg.users = users
      try {
        writeConfig(cfg)
      } catch (e) {
        return sendJson(res, 500, { code: 1, msg: '写入失败: ' + e.message })
      }
      return sendJson(res, 200, { code: 0 })
    }

    if (urlPath === '/api/config') {
      if (req.method !== 'POST') return sendJson(res, 405, { code: 1, msg: '方法不允许' })
      const sess = authSession(req)
      if (!sess || sess.role !== 'sysadmin') {
        return sendJson(res, 401, { code: 1, msg: '需要超级管理员登录' })
      }
      const body = await readJsonBody(req)
      if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return sendJson(res, 400, { code: 1, msg: '配置格式错误' })
      }
      const existing = loadConfig()
      // 前端配置不含 users；始终保留现有用户，避免覆盖或注入
      if (existing.users) body.users = existing.users
      else delete body.users
      let target
      try {
        target = writeConfig(body)
      } catch (e) {
        return sendJson(res, 500, { code: 1, msg: '写入失败: ' + e.message })
      }
      const result = { code: 0, msg: 'ok' }
      if (typeof target === 'string') result.path = target
      return sendJson(res, 200, result)
    }

    if (urlPath.startsWith('/api/')) {
      return sendJson(res, 404, { code: 404, msg: '接口不存在' })
    }
    return sendJson(res, 404, { code: 404, msg: 'Not Found' })
  }

  /**
   * 处理 /api/*、/config.json、/public-config.json 请求。
   * 命中返回 true，未命中返回 false（由调用方继续静态资源逻辑）。
   */
  async function handle(req, res, urlPath) {
    const p = urlPath || (req.url || '/').split('?')[0]
    const isManaged = p.startsWith('/api/') || p === '/config.json' || p === '/public-config.json'
    if (!isManaged) return false
    try {
      await route(req, res, p)
    } catch (e) {
      const status = e && e.statusCode ? e.statusCode : 500
      const msg = status === 413 ? '请求体过大' : '请求体解析失败'
      if (!res.headersSent) sendJson(res, status, { code: 1, msg: status === 500 ? ('服务器错误: ' + e.message) : msg })
      else { try { res.end() } catch (_) {} }
    }
    return true
  }

  return { handle, verifyToken, authSession, aesDecrypt }
}

module.exports = { createConfigApi, aesDecrypt }
