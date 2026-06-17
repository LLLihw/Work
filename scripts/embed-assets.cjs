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
 *   默认端口: 8080
 */
const http = require('http')
const path = require('path')

const PORT = parseInt(process.argv[2]) || parseInt(process.env.PORT) || 8080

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

  if (urlPath.startsWith('/api/')) {
    res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end('API not available in static mode')
    return
  }

  if (urlPath === '/') urlPath = '/index.html'

  // 直接尝试文件名匹配
  const assetKey = urlPath.startsWith('/') ? urlPath.slice(1) : urlPath
  serveFile(res, assetKey)
})

server.listen(PORT, () => {
  const count = Object.keys(ASSETS).length
  console.log(\`\\n  dcim-display server running at:\`)
  console.log(\`  http://localhost:\${PORT}/\`)
  console.log(\`  Embedded \${count} asset files\\n\`)
})
`

fs.writeFileSync(OUT, template, 'utf-8')
console.log(`  Written ${OUT}`)
console.log(`  Embedded ${Object.keys(assets).length} files`)
