import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import fs from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import authModule from './server-auth.cjs'

const { createConfigApi } = authModule
const projectRoot = path.dirname(fileURLToPath(import.meta.url))
const DEV_CONFIG_PATH = path.join(projectRoot, 'public', 'config.json')
const DEV_SECRET_PATH = path.join(projectRoot, '.session-secret')

function readDevConfig() {
  return JSON.parse(fs.readFileSync(DEV_CONFIG_PATH, 'utf8'))
}

function writeDevConfig(cfg) {
  fs.writeFileSync(DEV_CONFIG_PATH, JSON.stringify(cfg, null, 2) + '\n', 'utf8')
  return DEV_CONFIG_PATH
}

const configApi = createConfigApi({
  readConfig: readDevConfig,
  writeConfig: writeDevConfig,
  secretPath: DEV_SECRET_PATH,
})

function isManagedPath(urlPath) {
  return urlPath.startsWith('/api/') || urlPath === '/config.json' || urlPath === '/public-config.json'
}

// 读取当前配置的 apiBase，生成同源数据代理（路径前缀 → 目标 origin）
function readApiProxyTarget() {
  try {
    const cfg = readDevConfig()
    if (!cfg.apiBase) return null
    const u = new URL(cfg.apiBase)
    const prefix = u.pathname.replace(/\/+$/, '') || '/'
    if (prefix === '/') return null
    return { prefix, target: u.origin }
  } catch (_) {
    return null
  }
}

function proxyDataRequest(req, res, target) {
  const t = new URL(target)
  const client = t.protocol === 'https:' ? https : http
  const proxyReq = client.request({
    protocol: t.protocol,
    hostname: t.hostname,
    port: t.port || (t.protocol === 'https:' ? 443 : 80),
    path: req.url,
    method: req.method,
    headers: { ...req.headers, host: t.host },
  }, proxyRes => {
    res.writeHead(proxyRes.statusCode, proxyRes.headers)
    proxyRes.pipe(res)
  })
  proxyReq.on('error', err => {
    if (!res.headersSent) {
      res.statusCode = 502
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
    }
    if (!res.writableEnded) {
      res.end(JSON.stringify({ code: 502, msg: '数据接口代理失败: ' + err.message }))
    }
  })
  req.pipe(proxyReq)
}

function attachDataProxy(middlewares) {
  middlewares.use((req, res, next) => {
    const urlPath = (req.url || '/').split('?')[0]
    const proxy = readApiProxyTarget()
    if (proxy && (urlPath === proxy.prefix || urlPath.startsWith(proxy.prefix + '/'))) {
      proxyDataRequest(req, res, proxy.target)
      return
    }
    next()
  })
}

function attachConfigApi(middlewares) {
  middlewares.use((req, res, next) => {
    const urlPath = (req.url || '/').split('?')[0]
    if (!isManagedPath(urlPath)) return next()
    configApi.handle(req, res, urlPath)
      .then(handled => { if (!handled) next() })
      .catch(err => {
        if (!res.headersSent) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ code: 1, msg: '服务器错误: ' + err.message }))
        } else {
          next(err)
        }
      })
  })
}

function configApiPlugin() {
  return {
    name: 'ibms-config-api',
    configureServer(server) {
      // 数据代理需在本地鉴权中间件之前，兼容 apiBase 以 /api/ 开头的情况
      attachDataProxy(server.middlewares)
      attachConfigApi(server.middlewares)
    },
    configurePreviewServer(server) {
      attachDataProxy(server.middlewares)
      attachConfigApi(server.middlewares)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue(), configApiPlugin()],
  base: './',  // 相对路径，适配 pkg 打包后的任意部署位置
  server: {
    port: 3000,       // dev server 端口
  },
  preview: {
    port: 3000,       // vite preview 端口
  },
  build: {
    target: 'chrome80',   // 兼容 Android 5.1.1 Chrome 80（JS 语法降级）
  },
})
