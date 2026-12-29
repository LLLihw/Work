/**
 * 将 dist/ 下所有静态资源内嵌到 server.embed.cjs
 * 生成一个自包含的服务器文件，pkg 打包时无需 assets 配置
 *
 * 用法: node scripts/embed-assets.cjs
 */
const fs   = require('fs')
const path = require('path')

const DIST = path.join(__dirname, '..', 'dist')
const OUT  = path.join(__dirname, '..', 'server.embed.cjs')

// 递归读取目录下所有文件
function walkDir(dir, base = '') {
  const files = {}
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  for (const entry of entries) {
    const relPath = base + entry.name
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      Object.assign(files, walkDir(fullPath, relPath + '/'))
    } else {
      const buf = fs.readFileSync(fullPath)
      files[relPath] = buf.toString('base64')
    }
  }
  return files
}

console.log('  Reading dist/ files...')
const assets = walkDir(DIST)

// 生成内嵌服务器代码
const template = `/**
 * dcim-display 内嵌静态资源服务器
 * 由 scripts/embed-assets.cjs 自动生成，不要手动编辑
 *
 * 用法:
 *   node server.embed.cjs [port]
 *   端口优先级: 命令行 > 环境变量 > exe同级config.json > 默认3000
 */
const http = require('http')
const https = require('https')
const path = require('path')
const fs   = require('fs')
const { createConfigApi } = require('./server-auth.cjs')

// ---- 端口: 命令行 > 环境变量 > 外部 config.json > 默认 3000 ----
function readPort() {
  if (process.argv[2]) return parseInt(process.argv[2])
  if (process.env.PORT) return parseInt(process.env.PORT)
  const configPath = path.join(path.dirname(process.execPath), 'config.json')
  try {
    if (fs.existsSync(configPath)) {
      const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'))
      if (cfg.port) return cfg.port
    }
  } catch (_) {}
  return 3000
}
const PORT = readPort()

// ---- 查找外部 config.json ----
function findExternalConfig() {
  const candidates = [
    path.join(path.dirname(process.execPath), 'config.json'),
    path.join(process.cwd(), 'config.json'),
  ]
  for (const f of candidates) {
    if (fs.existsSync(f)) return f
  }
  return null
}

function configWritePath() {
  const ext = findExternalConfig()
  if (ext) return ext
  const base = process.pkg ? path.dirname(process.execPath) : process.cwd()
  return path.join(base, 'config.json')
}

function readConfig() {
  const ext = findExternalConfig()
  if (ext) return JSON.parse(fs.readFileSync(ext, 'utf8'))
  const embedded = getFile('config.json')
  if (embedded) return JSON.parse(embedded.toString('utf8'))
  return { users: [] }
}

function writeConfig(cfg) {
  const p = configWritePath()
  fs.writeFileSync(p, JSON.stringify(cfg, null, 2), 'utf8')
  return p
}

// ---- 读取数据接口地址（同源代理用） ----
function readApiBase() {
  try {
    const cfg = readConfig()
    if (cfg && cfg.apiBase) {
      const u = new URL(cfg.apiBase)
      const prefix = u.pathname.replace(/\\/+$/, '') || '/'
      if (prefix !== '/') return { prefix, target: u.origin }
    }
  } catch (_) {}
  return null
}

// ---- 把数据接口请求转发到真实后端（规避浏览器跨域，转发请求头） ----
function proxyRequest(req, res, target) {
  const t = new URL(target)
  const client = t.protocol === 'https:' ? https : http
  const options = {
    protocol: t.protocol,
    hostname: t.hostname,
    port: t.port || (t.protocol === 'https:' ? 443 : 80),
    path: req.url,
    method: req.method,
    headers: Object.assign({}, req.headers, { host: t.host }),
  }
  const p = client.request(options, pres => {
    res.writeHead(pres.statusCode, pres.headers)
    pres.pipe(res)
  })
  p.on('error', err => {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' })
    }
    if (!res.writableEnded) {
      res.end(JSON.stringify({ code: 502, msg: '数据接口代理失败: ' + err.message }))
    }
  })
  req.pipe(p)
}

const SECRET_PATH = path.join(path.dirname(configWritePath()), '.session-secret')
const configApi = createConfigApi({ readConfig, writeConfig, secretPath: SECRET_PATH })

// ---- 内嵌的静态资源 ----
const ASSETS = ${JSON.stringify(assets, null, 2)}

// 从 base64 解码文件内容，缓存在内存
const CACHE = {}
function getFile(name) {
  if (CACHE[name]) return CACHE[name]
  const b64 = ASSETS[name]
  if (!b64) return null
  CACHE[name] = Buffer.from(b64, 'base64')
  return CACHE[name]
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css':  'text/css; charset=utf-8',
  '.js':   'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png':  'image/png',
  '.jpg':  'image/jpeg',
  '.svg':  'image/svg+xml',
  '.ico':  'image/x-icon',
  '.woff': 'font/woff',
  '.woff2':'font/woff2',
}

function serveFile(res, name) {
  const data = getFile(name)
  if (!data) {
    // SPA fallback: 返回 index.html
    const index = getFile('index.html')
    if (index) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache' })
      res.end(index)
      return
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('404 Not Found')
    return
  }
  const ext = path.extname(name).toLowerCase()
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
  })
  res.end(data)
}

const server = http.createServer((req, res) => {
  let urlPath = req.url.split('?')[0]

  if (urlPath === '/__debug') {
    const extConfig = findExternalConfig()
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({
      PORT,
      externalConfig: extConfig,
      configWritePath: configWritePath(),
      execPath: process.execPath,
      cwd: process.cwd(),
    }, null, 2))
    return
  }

  // 同源代理：把数据接口请求转发到真实后端
  const apiBase = readApiBase()
  if (apiBase && (urlPath === apiBase.prefix || urlPath.startsWith(apiBase.prefix + '/'))) {
    proxyRequest(req, res, apiBase.target)
    return
  }

  // 登录、会话、配置保存与带鉴权的 /config.json 由共享鉴权模块处理
  if (urlPath.startsWith('/api/') || urlPath === '/config.json' || urlPath === '/public-config.json') {
    configApi.handle(req, res, urlPath).catch(err => {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' })
        res.end(JSON.stringify({ code: 1, msg: '服务器错误: ' + err.message }))
      } else {
        try { res.end() } catch (_) {}
      }
    })
    return
  }

  if (urlPath === '/') urlPath = '/index.html'

  const assetKey = urlPath.startsWith('/') ? urlPath.slice(1) : urlPath
  serveFile(res, assetKey)
})

server.listen(PORT, () => {
  const count = Object.keys(ASSETS).length
  console.log('\\n  dcim-display server running at:')
  console.log('  http://localhost:' + PORT + '/')
  console.log('  Embedded ' + count + ' asset files\\n')
  const extConfig = findExternalConfig()
  if (extConfig) {
    console.log('[config] 外部配置: ' + extConfig)
    console.log('[config] 端口来源: config.json (port=' + PORT + ')\\n')
  }
  console.log('[config] 配置写出位置: ' + configWritePath() + '\\n')
})
`

fs.writeFileSync(OUT, template, 'utf-8')
console.log(`  Written ${OUT}`)
console.log(`  Embedded ${Object.keys(assets).length} files`)
