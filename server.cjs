/**
 * dcim-display 静态资源服务器 + 配置/登录 API
 * 支持 pkg 打包和直接 node 运行
 *
 * 用法:
 *   node server.cjs [port]
 *   dcim-display.exe [port]
 *   默认端口: 3000
 */
const http = require('http')
const https = require('https')
const fs   = require('fs')
const path = require('path')
const { createConfigApi } = require('./server-auth.cjs')

// 端口优先级: 命令行参数 > 环境变量 > 外部 config.json > 默认 3000
function readPort() {
  if (process.argv[2]) return parseInt(process.argv[2])
  if (process.env.PORT) return parseInt(process.env.PORT)
  // 尝试读外部 config.json
  const configPath = path.join(path.dirname(process.execPath), 'config.json')
  try {
    if (fs.existsSync(configPath)) {
      const cfg = JSON.parse(fs.readFileSync(configPath, 'utf8'))
      if (cfg.port) return cfg.port
    }
  } catch (_) {}
  const cwdConfig = path.join(process.cwd(), 'config.json')
  try {
    if (fs.existsSync(cwdConfig)) {
      const cfg = JSON.parse(fs.readFileSync(cwdConfig, 'utf8'))
      if (cfg.port) return cfg.port
    }
  } catch (_) {}
  return 3000
}
const PORT = readPort()

// ---- 静态资源根目录 ----
// pkg 打包后 __dirname 是虚拟路径，文件在 /snapshot/.../dist/
// 直接 node 运行时在项目根目录的 dist/
function findDistRoot() {
  const candidates = [
    path.join(__dirname, 'dist'),                       // pkg 虚拟路径 / node 运行
    path.join(path.dirname(process.execPath), 'dist'),   // exe 同级目录
    path.join(process.cwd(), 'dist'),                    // 当前工作目录
  ]
  for (const dir of candidates) {
    const indexPath = path.join(dir, 'index.html')
    if (fs.existsSync(indexPath)) {
      return dir
    }
  }
  // fallback: 返回第一个候选
  return candidates[0]
}

const ROOT = findDistRoot()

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

function mimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase()
  return MIME[ext] || 'application/octet-stream'
}

function serveFile(res, filePath) {
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      res.end('404 Not Found')
      return
    }
    const ext = path.extname(filePath).toLowerCase()
    res.writeHead(200, {
      'Content-Type': mimeType(filePath),
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600',
    })
    res.end(data)
  })
}

// 查找外部 config.json（exe 同级 / 当前目录）
function findExternalConfig() {
  const candidates = [
    path.join(path.dirname(process.execPath), 'config.json'),  // exe 同级
    path.join(process.cwd(), 'config.json'),                    // 当前目录
  ]
  for (const f of candidates) {
    if (fs.existsSync(f)) return f
  }
  return null
}

// 读取 config.json：优先外部文件，其次 dist/config.json
function configReadPath() {
  return findExternalConfig() || path.join(ROOT, 'config.json')
}

// 写入 config.json：已存在外部配置则写回该文件；否则写到 exe 同级（打包）或当前目录
function configWritePath() {
  const external = findExternalConfig()
  if (external) return external
  const baseDir = process.pkg ? path.dirname(process.execPath) : process.cwd()
  return path.join(baseDir, 'config.json')
}

function sessionSecretPath() {
  const dir = path.dirname(configWritePath())
  return path.join(dir, '.session-secret')
}

function readConfigFile() {
  const file = configReadPath()
  if (!fs.existsSync(file)) return {}
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

function writeConfigFile(cfg) {
  const file = configWritePath()
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify(cfg, null, 2) + '\n', 'utf8')
  return file
}

const configApi = createConfigApi({
  readConfig: readConfigFile,
  writeConfig: writeConfigFile,
  secretPath: sessionSecretPath,
})

function isManagedPath(urlPath) {
  return urlPath.startsWith('/api/') || urlPath === '/config.json' || urlPath === '/public-config.json'
}

// 读取数据接口地址，返回 { prefix, target }（同源代理用）
function readApiBase() {
  try {
    const cfg = readConfigFile()
    if (cfg && cfg.apiBase) {
      const u = new URL(cfg.apiBase)
      const prefix = u.pathname.replace(/\/+$/, '') || '/'
      if (prefix !== '/') return { prefix, target: u.origin }
    }
  } catch (_) {}
  return null
}

// 把请求转发到真实数据接口（规避浏览器跨域，同时透传请求头）
function proxyRequest(req, res, target) {
  const t = new URL(target)
  const client = t.protocol === 'https:' ? https : http
  const options = {
    protocol: t.protocol,
    hostname: t.hostname,
    port: t.port || (t.protocol === 'https:' ? 443 : 80),
    path: req.url,
    method: req.method,
    headers: { ...req.headers, host: t.host },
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

const server = http.createServer((req, res) => {
  let urlPath = req.url.split('?')[0]

  // 诊断端点
  if (urlPath === '/__debug') {
    const extConfig = findExternalConfig()
    const info = {
      root: ROOT,
      exists: fs.existsSync(ROOT),
      indexExists: fs.existsSync(path.join(ROOT, 'index.html')),
      dirname: __dirname,
      cwd: process.cwd(),
      execPath: process.execPath,
      externalConfig: extConfig,
      configRead: configReadPath(),
      configWrite: configWritePath(),
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify(info, null, 2))
    return
  }

  // 同源代理：把数据接口请求转发到真实后端
  const apiBase = readApiBase()
  if (apiBase && (urlPath === apiBase.prefix || urlPath.startsWith(apiBase.prefix + '/'))) {
    proxyRequest(req, res, apiBase.target)
    return
  }

  if (isManagedPath(urlPath)) {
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

  let filePath = path.join(ROOT, urlPath)

  // SPA fallback: 路径不含扩展名则返回 index.html
  if (!path.extname(filePath)) {
    filePath = path.join(ROOT, 'index.html')
  }

  // 调试日志
  if (!fs.existsSync(filePath)) {
    console.log(`[404] ${urlPath} → ${filePath}`)
  }

  serveFile(res, filePath)
})

server.listen(PORT, () => {
  console.log(`\n  dcim-display server running at:`)
  console.log(`  http://localhost:${PORT}/`)
  console.log(`  Static root: ${ROOT}`)
  console.log(`  Config read: ${configReadPath()}`)
  console.log(`  Config write: ${configWritePath()}\n`)
})
