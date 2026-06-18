/**
 * dcim-display 静态资源服务器
 * 支持 pkg 打包和直接 node 运行
 *
 * 用法:
 *   node server.cjs [port]
 *   dcim-display.exe [port]
 *   默认端口: 8080
 */
const http = require('http')
const fs   = require('fs')
const path = require('path')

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
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify(info, null, 2))
    return
  }

  if (urlPath.startsWith('/api/')) {
    res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('API not available in static mode')
    return
  }

  // config.json 优先读外部文件（部署后可修改）
  if (urlPath === '/config.json') {
    const extConfig = findExternalConfig()
    if (extConfig) {
      console.log(`[config] 使用外部配置: ${extConfig}`)
      serveFile(res, extConfig)
      return
    }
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
  console.log(`  Static root: ${ROOT}\n`)
})
