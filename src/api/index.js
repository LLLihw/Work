/**
 * 动环监控系统 - REST API 接口层
 *
 * 启动时自动读取 public/config.json，打包后可直接编辑此文件修改配置。
 * config.json 字段:
 *   apiBase          - 数据接口地址（如 http://127.0.0.1:8888/public，前端转同源路径由代理转发）
 *   apiKey           - API 密钥（X-Api-Key / x-token 请求头）
 *   mock             - 是否使用模拟数据
 *   refreshInterval  - 刷新间隔(毫秒)
 */

import axios from 'axios'
import CryptoJS from 'crypto-js'
import { getAppConfig, setAppConfig, setPublicConfigInfo } from '../config/appConfig.js'
import { getToken, clearSession } from '../utils/session.js'

// ---- 默认值（会被 config.json 覆盖） ----
let MOCK = false
let BASE = 'http://127.0.0.1:8888/public'
let API_KEY = ''

// 绝对接口地址 → 同源相对路径（由 Vite / server.cjs 代理转发到真实后端，规避浏览器跨域）
function toBasePath(apiBase) {
  try {
    return new URL(apiBase).pathname.replace(/\/+$/, '') || '/'
  } catch (_) {
    return apiBase
  }
}

/** Mock 模式下记录用户下发的点值，使开关等控制操作在页面刷新后仍能看到结果 */
const mockValueOverrides = new Map()

const http = axios.create({
  baseURL: toBasePath(BASE),
  timeout: 15000
})

const AES_KEY_HEX = '4f2a8c1e6d3b7f9a5e0c4d8f2b6a1e3c7f5b9d0a4e8c2f6b1a5d9e3c7f0b4a8d'

/** 对密码做 AES-CBC + PKCS7 加密；结果 Base64 = iv(16字节) + 密文(含填充) */
function aesEncrypt(plaintext) {
  const key = CryptoJS.enc.Hex.parse(AES_KEY_HEX)
  const iv = CryptoJS.lib.WordArray.random(16)
  const encrypted = CryptoJS.AES.encrypt(String(plaintext), key, {
    iv,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7
  })
  return CryptoJS.enc.Base64.stringify(iv.concat(encrypted.ciphertext))
}

async function readJson(res) {
  try {
    return await res.json()
  } catch (e) {
    return null
  }
}

// ---- 运行时配置加载 ----
let configLoaded = false

/** 应用运行时配置（apiBase / apiKey / mock / refreshInterval 并写入 appConfig） */
export function applyRuntimeConfig(cfg) {
  if (!cfg || typeof cfg !== 'object') return
  if (cfg.apiBase) {
    BASE = cfg.apiBase
    http.defaults.baseURL = toBasePath(BASE)
  }
  if (cfg.apiKey !== undefined) setApiKey(cfg.apiKey)
  if (cfg.mock !== undefined) MOCK = cfg.mock
  if (cfg.refreshInterval != null) {
    import('../composables/useRefresh.js').then(m => {
      m.setRefreshInterval?.(cfg.refreshInterval)
    }).catch(() => {})
  }
  setAppConfig(cfg)
}

/** 运行时修改 API 密钥（同时兼容 X-Api-Key 与后端 Swagger 约定的 x-token 请求头） */
export function setApiKey(key) {
  API_KEY = String(key || '').trim()
  if (API_KEY) {
    http.defaults.headers.common['X-Api-Key'] = API_KEY
    http.defaults.headers.common['x-token'] = API_KEY
  } else {
    delete http.defaults.headers.common['X-Api-Key']
    delete http.defaults.headers.common['x-token']
  }
}

export function getApiKey() { return API_KEY }

/**
 * 加载应用配置（需登录；服务端 /config.json 会剥离 users）
 * @param {boolean} force 忽略缓存强制重新拉取
 */
export async function loadConfig(force = false) {
  if (configLoaded && !force) return getAppConfig()
  const token = getToken()
  const headers = token ? { Authorization: `Bearer ${token}` } : {}
  let res
  try {
    res = await fetch('/config.json', { cache: 'no-cache', headers })
  } catch (e) {
    const err = new Error('无法连接服务，配置加载失败')
    err.status = 0
    throw err
  }
  if (res.status === 401) {
    const err = new Error('登录已失效，请重新登录')
    err.status = 401
    throw err
  }
  if (!res.ok) {
    const err = new Error(`配置加载失败 (HTTP ${res.status})`)
    err.status = res.status
    throw err
  }
  const cfg = await readJson(res)
  if (!cfg || typeof cfg !== 'object') {
    const err = new Error('配置文件格式错误')
    err.status = res.status
    throw err
  }
  applyRuntimeConfig(cfg)
  configLoaded = true
  return cfg
}

/** 登录前公开的品牌信息（品牌/楼宇名/标题） */
export async function loadPublicConfig() {
  try {
    const res = await fetch('/public-config.json', { cache: 'no-cache' })
    if (res.ok) {
      const info = await readJson(res)
      if (info) setPublicConfigInfo(info)
    }
  } catch (e) {
    // 旧服务或纯静态部署没有 public-config.json，忽略
  }
}

export function getApiBase() { return BASE }

export function getConfigLoaded() { return configLoaded }

/** 保存配置（服务端校验 sysadmin token，写回外部 config.json；users 由服务端保留） */
export async function saveConfig(cfg) {
  const token = getToken()
  const res = await fetch('/api/config', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify(cfg)
  })
  const data = await readJson(res)
  if (res.status === 401) {
    clearSession()
    const err = new Error((data && data.msg) || '登录已失效，请重新登录')
    err.status = 401
    throw err
  }
  if (!res.ok || !data || data.code !== 0) {
    const err = new Error((data && data.msg) || `保存失败 (HTTP ${res.status})`)
    err.status = res.status
    throw err
  }
  return data
}

// ============================================================
// 登录 / 鉴权接口（同源 /api/*）
// ============================================================

export async function loginApi(username, password) {
  const res = await fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: aesEncrypt(password) })
  })
  const data = await readJson(res)
  return data || { code: 1, msg: '登录服务响应异常' }
}

export async function logoutApi(token) {
  try {
    await fetch('/api/logout', {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
  } catch (e) {}
}

/** 校验 token；返回 HTTP 状态码和服务端数据（网络异常 status=0） */
export async function verifyApi(token) {
  try {
    const res = await fetch('/api/verify', {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
    const data = await readJson(res)
    return { status: res.status, data }
  } catch (e) {
    return { status: 0, data: null }
  }
}

export async function changePasswordApi(token, username, oldPwd, newPwd) {
  const res = await fetch('/api/password', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({
      username,
      oldPwd: aesEncrypt(oldPwd),
      newPwd: aesEncrypt(newPwd)
    })
  })
  const data = await readJson(res)
  if (res.status === 401) {
    clearSession()
    return data && data.code !== 0 ? data : { code: 1, msg: '登录已失效，请重新登录' }
  }
  return data || { code: 1, msg: `修改失败 (HTTP ${res.status})` }
}

// ============================================================
// 工具函数
// ============================================================

function rand(min, max, decimals = 1) {
  const v = Math.random() * (max - min) + min
  return +v.toFixed(decimals)
}

function nowMinus(minutes) {
  const d = new Date()
  d.setMinutes(d.getMinutes() - minutes)
  return d.toISOString()
}

function genTrend(minutes, base, amplitude, decimals = 1) {
  const points = []
  for (let i = minutes; i >= 0; i -= Math.max(1, Math.floor(minutes / 60))) {
    points.push({
      time: nowMinus(i),
      value: +(base + Math.sin(i * 0.3) * amplitude + rand(-amplitude * 0.3, amplitude * 0.3)).toFixed(decimals)
    })
  }
  return points
}

// ============================================================
// 1. 总览实时数据
// ============================================================
export async function fetchOverview() {
  if (MOCK) {
    await sleep(200)
    return {
      systemStatus: 'normal', // normal | warning | alarm
      totalPower: rand(120, 160, 1),
      totalRatedPower: 200,
      avgTemperature: rand(22, 25, 1),
      avgHumidity: rand(45, 55, 1),
      maxTemperature: { value: rand(27, 30, 1), location: '冷通道2-机柜B12' },
      minTemperature: { value: rand(19, 21, 1), location: '冷通道1-机柜A03' },
      deviceStats: {
        total: 128,
        online: 124,
        offline: 2,
        alarm: 3
      },
      areas: [
        { id: 1, name: '冷通道1', type: 'cold-aisle', status: 'normal', temp: rand(22, 24, 1), humidity: rand(46, 52, 1), deviceCount: 32, alarmCount: 0 },
        { id: 2, name: '冷通道2', type: 'cold-aisle', status: 'warning', temp: rand(25, 28, 1), humidity: rand(43, 50, 1), deviceCount: 32, alarmCount: 2 },
        { id: 3, name: '冷通道3', type: 'cold-aisle', status: 'normal', temp: rand(21, 24, 1), humidity: rand(47, 53, 1), deviceCount: 32, alarmCount: 0 },
        { id: 4, name: '配电室', type: 'power-room', status: 'normal', temp: rand(24, 27, 1), humidity: rand(40, 48, 1), deviceCount: 32, alarmCount: 1 }
      ],
      upsSummary: {
        status: 'online', // online | battery | bypass | fault
        loadPercent: rand(35, 50, 1),
        batteryRemaining: rand(70, 95, 1),
        outputPower: rand(90, 130, 1)
      },
      powerTrend24h: {
        total: genTrend(1440, 145, 12, 1),
        it: genTrend(1440, 95, 10, 1),
        ac: genTrend(1440, 42, 5, 1)
      },
      alarmTrend24h: Array.from({ length: 24 }, (_, i) => ({
        hour: i,
        critical: Math.floor(Math.random() * 3),
        major: Math.floor(Math.random() * 5),
        minor: Math.floor(Math.random() * 8)
      })),
      recentEvents: Array.from({ length: 6 }, (_, i) => ({
        time: nowMinus(i * 45),
        type: ['info', 'warning', 'alarm', 'info', 'info', 'warning'][i],
        message: [
          '冷通道2 温度超过阈值 28.5°C',
          'UPS 切换至旁路模式',
          '冷通道1 精密空调1# 风机故障',
          '配电室 3#回路 电流越限',
          '冷通道2 水侵传感器报警',
          '冷通道3 精密配电柜 通信中断'
        ][i]
      }))
    }
  }
  return http.get('/realtime/overview').then(r => r.data)
}

// ============================================================
// 2. 冷通道实时数据
// ============================================================
export async function fetchColdAisle(id) {
  if (MOCK) {
    await sleep(200)
    const temps = Array.from({ length: 12 }, (_, i) => ({
      id: `T${id}${String(i + 1).padStart(2, '0')}`,
      name: `温感-${String.fromCharCode(65 + i)}`,
      temperature: rand(20, 30, 1),
      humidity: rand(40, 60, 1),
      status: Math.random() > 0.85 ? 'warning' : 'normal'
    }))
    return {
      id,
      name: `冷通道${id}`,
      status: id === 2 ? 'warning' : 'normal',
      sensors: {
        temperature: temps,
        smoke: [
          { id: `SM${id}01`, name: '烟雾探测器-A', status: 'normal', value: '正常' },
          { id: `SM${id}02`, name: '烟雾探测器-B', status: 'normal', value: '正常' }
        ],
        water: [
          { id: `WL${id}01`, name: '漏水绳-左', status: id === 2 ? 'alarm' : 'normal', value: id === 2 ? '检测到漏水' : '正常' },
          { id: `WL${id}02`, name: '漏水绳-右', status: 'normal', value: '正常' }
        ]
      },
      acs: Array.from({ length: 4 + (id % 3) }, (_, i) => ({
        id: `AC${id}${String(i + 1).padStart(2, '0')}`,
        name: `精密空调${id}-${i + 1}#`,
        powerStatus: Math.random() > 0.1 ? 'on' : 'off',
        mode: ['cooling', 'dehumidify', 'cooling', 'heating', 'fan'][i % 5],
        systemStatus: Math.random() > 0.9 ? 'warning' : 'normal',
        supplyTemp: rand(18, 22, 1),
        returnTemp: rand(26, 30, 1),
        supplyHumidity: rand(45, 52, 1),
        fanSpeed: rand(55, 95, 0)
      })),
      precisionPdu: {
        id: `PPDU${id}01`,
        name: `精密配电柜${id}#`,
        branches: Array.from({ length: 6 }, (_, i) => ({
          id: `BR${id}${String(i + 1).padStart(2, '0')}`,
          name: `回路${i + 1}`,
          current: rand(5, 25, 1),
          power: rand(1, 5.5, 2),
          powerFactor: rand(0.85, 0.99, 2),
          status: 'normal'
        }))
      },
      temperatureTrend24h: genTrend(1440, 24, 3),
      humidityTrend24h: genTrend(1440, 50, 5),
      alarms: id === 2 ? [
        { time: nowMinus(15), severity: 'critical', message: '温度越限 28.5°C (机柜B12)' },
        { time: nowMinus(60), severity: 'major', message: '漏水绳-左 检测到漏水' }
      ] : [
        { time: nowMinus(120), severity: 'minor', message: '温度传感器T203 通信延迟' }
      ]
    }
  }
  return http.get(`/realtime/cold-aisle/${id}`).then(r => r.data)
}

// ============================================================
// 3. 配电室实时数据
// ============================================================
export async function fetchPowerRoom() {
  if (MOCK) {
    await sleep(200)
    const upsGen = (i) => ({
      id: `UPS0${i + 1}`,
      name: `UPS-${i + 1}#`,
      status: i === 1 ? 'bypass' : 'online',
      mode: i === 1 ? '旁路' : '在线',
      input: {
        voltage: { a: rand(218, 222, 1), b: rand(218, 222, 1), c: rand(218, 222, 1) },
        current: { a: rand(30, 50, 1), b: rand(30, 50, 1), c: rand(30, 50, 1) },
        frequency: rand(49.8, 50.2, 1),
        powerFactor: rand(0.93, 0.99, 2)
      },
      output: {
        voltage: { a: rand(218, 222, 1), b: rand(218, 222, 1), c: rand(218, 222, 1) },
        current: { a: rand(30, 50, 1), b: rand(30, 50, 1), c: rand(30, 50, 1) },
        frequency: rand(49.8, 50.2, 1),
        activePower: rand(80, 130, 1),
        apparentPower: rand(85, 140, 1),
        powerFactor: rand(0.92, 0.98, 2)
      },
      bypass: {
        voltage: { a: rand(218, 222, 1), b: rand(218, 222, 1), c: rand(218, 222, 1) },
        frequency: rand(49.8, 50.2, 1),
        status: '正常'
      },
      battery: {
        voltage: rand(430, 450, 1),
        current: rand(-5, 5, 1),
        capacity: rand(70, 95, 1),
        remainingMinutes: rand(35, 90, 0),
        temperature: rand(22, 28, 1),
        status: i === 1 ? '警告' : '正常'
      },
      loadPercent: { a: rand(35, 55, 1), b: rand(35, 55, 1), c: rand(35, 55, 1) },
      efficiency: rand(92, 96, 1),
      temperature: rand(28, 35, 1)
    })

    const pduGen = (i) => ({
      id: `PDU${String(i + 1).padStart(2, '0')}`,
      name: `配电柜-${i + 1}#`,
      status: Math.random() > 0.9 ? 'warning' : 'normal',
      input: {
        voltage: { a: rand(378, 382, 1), b: rand(378, 382, 1), c: rand(378, 382, 1) },
        current: { a: rand(150, 260, 1), b: rand(150, 260, 1), c: rand(150, 260, 1) },
        activePower: rand(110, 160, 1),
        reactivePower: rand(15, 35, 1),
        apparentPower: rand(115, 165, 1),
        powerFactor: rand(0.92, 0.98, 2)
      },
      branches: Array.from({ length: 6 }, (_, j) => ({
        id: `BR${i + 1}${String(j + 1).padStart(2, '0')}`,
        name: `支路${i + 1}-${j + 1}`,
        breakerStatus: Math.random() > 0.05,
        current: rand(10, 50, 1),
        power: rand(2, 12, 2),
        energy: rand(4000, 18000, 0),
        status: Math.random() > 0.92 ? 'warning' : 'normal'
      }))
    })

    return {
      status: 'normal',
      upsList: [upsGen(0), upsGen(1), upsGen(2)],
      pduList: [pduGen(0), pduGen(1), pduGen(2), pduGen(3)],
      environment: {
        temperature: rand(24, 28, 1),
        humidity: rand(35, 48, 1),
        smoke: { status: 'normal', value: '正常' },
        water: { status: 'normal', value: '正常' }
      },
      upsLoadTrend24h: genTrend(1440, 45, 10),
      energyTrend7d: Array.from({ length: 7 }, (_, i) => ({
        date: new Date(Date.now() - (6 - i) * 86400000).toISOString().slice(0, 10),
        value: rand(2800, 3300, 0)
      })),
      alarms: [
        { time: nowMinus(30), severity: 'minor', message: '配电柜-2# 支路5 电流越上限' },
        { time: nowMinus(120), severity: 'warning', message: 'UPS-2# 切换至旁路模式' },
        { time: nowMinus(180), severity: 'warning', message: 'UPS-2# 电池电压偏低' }
      ]
    }
  }
  return http.get('/realtime/power-room').then(r => r.data)
}

// ============================================================
// 4. UPS 实时数据
// ============================================================
export async function fetchUpsRealtime() {
  if (MOCK) {
    await sleep(150)
    return {
      id: 'UPS01',
      name: 'UPS-1#',
      status: 'online',
      mode: '在线',
      inputVoltage: { a: 220.5, b: 219.8, c: 221.2 },
      outputVoltage: { a: 220.0, b: 220.1, c: 219.9 },
      loadPercent: rand(35, 55, 1),
      batteryCapacity: rand(75, 95, 1),
      batteryRemaining: rand(40, 90, 0),
      efficiency: rand(92, 96, 1)
    }
  }
  return http.get('/realtime/ups').then(r => r.data)
}

// ============================================================
// 5. 配电柜实时数据
// ============================================================
export async function fetchPduRealtime(id) {
  if (MOCK) {
    await sleep(150)
    return {
      id,
      name: `配电柜${id}`,
      inputVoltage: { a: 380, b: 381, c: 379 },
      inputCurrent: { a: rand(180, 250, 1), b: rand(180, 250, 1), c: rand(180, 250, 1) },
      activePower: rand(130, 160, 1),
      powerFactor: rand(0.92, 0.98, 2),
      branches: Array.from({ length: 8 }, (_, i) => ({
        name: `支路${i + 1}`,
        current: rand(10, 45, 1),
        power: rand(2, 10, 2),
        status: 'normal'
      }))
    }
  }
  return http.get(`/realtime/pdu/${id}`).then(r => r.data)
}

// ============================================================
// 6. 精密空调实时数据
// ============================================================
export async function fetchAcRealtime(id) {
  if (MOCK) {
    await sleep(150)
    return {
      id,
      name: `精密空调${id}#`,
      status: 'running',
      supplyTemp: rand(18, 21, 1),
      returnTemp: rand(26, 30, 1),
      supplyHumidity: rand(45, 52, 1),
      fanSpeed: rand(60, 90, 0),
      coolingCapacity: rand(70, 85, 0),
      compressorStatus: 'running'
    }
  }
  return http.get(`/realtime/ac/${id}`).then(r => r.data)
}

// ============================================================
// 7. 传感器实时数据
// ============================================================
export async function fetchSensors({ type, area } = {}) {
  if (MOCK) {
    await sleep(150)
    const count = type === 'smoke' ? 4 : type === 'water' ? 4 : 12
    return Array.from({ length: count }, (_, i) => ({
      id: `${type || 's'}${String(i + 1).padStart(2, '0')}`,
      name: `${type || '传感器'}-${i + 1}`,
      area: area || `冷通道${Math.ceil((i + 1) / 4)}`,
      temperature: type === 'temperature' || !type ? rand(20, 30, 1) : undefined,
      humidity: type === 'humidity' || !type ? rand(40, 60, 1) : undefined,
      status: Math.random() > 0.9 ? 'warning' : 'normal',
      value: type === 'smoke' ? '正常' : type === 'water' ? '正常' : undefined
    }))
  }
  return http.get('/realtime/sensors', { params: { type, area } }).then(r => r.data)
}

// ============================================================
// 8. 历史数据查询
// ============================================================
export async function fetchHistory({ device, metric, range = '24h' } = {}) {
  if (MOCK) {
    await sleep(300)
    const minutes = range === '7d' ? 10080 : range === '30d' ? 43200 : 1440
    const base = metric === 'temperature' ? 24 : metric === 'humidity' ? 50 : metric === 'power' ? 140 : 45
    const amplitude = metric === 'temperature' ? 3 : metric === 'humidity' ? 5 : 15
    return {
      device,
      metric,
      range,
      points: genTrend(minutes, base, amplitude)
    }
  }
  return http.get('/history', { params: { device, metric, range } }).then(r => r.data)
}

// ============================================================
// 9. 告警数据 — POST /event/getList
// ============================================================

/** 活跃告警（closeTs 为空的未恢复事件），可选 refXid 按区域过滤 */
export async function fetchActiveAlarms(refXid) {
  if (MOCK) {
    await sleep(200)
    const all = [
      { id: 1, time: nowMinus(5), severity: 'critical', source: '冷通道2-温感B12', message: '温度越限 28.5°C', value: '28.5°C', threshold: '27°C', refXid: '02' },
      { id: 2, time: nowMinus(15), severity: 'major', source: '配电室-UPS', message: 'UPS电池电压偏低', value: '428V', threshold: '430V', refXid: '04' },
      { id: 3, time: nowMinus(30), severity: 'minor', source: '冷通道1-精密空调1#', message: '回风温度偏高', value: '29.2°C', threshold: '29°C', refXid: '01' },
      { id: 4, time: nowMinus(45), severity: 'critical', source: '冷通道2-漏水绳左', message: '检测到漏水', value: '报警', threshold: '干燥', refXid: '02' },
      { id: 5, time: nowMinus(60), severity: 'minor', source: '配电室-支路5', message: '电流越上限', value: '48.2A', threshold: '45A', refXid: '04' },
      { id: 6, time: nowMinus(120), severity: 'warning', source: '冷通道3-温感C05', message: '传感器通信延迟', value: '超时', threshold: '3s', refXid: '03' },
      // 新接入子系统（演示数据）
      { id: 7, time: nowMinus(8), severity: 'major', source: '公共区-AHU-2#', message: '送风温度偏差过大', value: '16.8°C', threshold: '18°C', refXid: '11' },
      { id: 8, time: nowMinus(35), severity: 'minor', source: '公共区-环境监测', message: '平均湿度偏高', value: '68%RH', threshold: '65%RH', refXid: '11' },
      { id: 9, time: nowMinus(12), severity: 'critical', source: '锅炉房-1#锅炉', message: '蒸汽压力偏高', value: '1.22 MPa', threshold: '1.20 MPa', refXid: '12' },
      { id: 10, time: nowMinus(18), severity: 'major', source: '网络机房-UPS主机', message: 'UPS 风扇故障', refXid: '14' }
    ]
    if (Array.isArray(refXid)) return all.filter(a => refXid.includes(a.refXid))
    return refXid ? all.filter(a => a.refXid === refXid) : all
  }

  // 支持单个 refXid 或多个 refXids（多个时并行查询后合并去重）
  // 真实后端的 refXid 是数据点 xid（8 位数字）；页面上的区域分组标识（如 '14'）
  // 不是有效 xid，交给后端过滤会返回空列表，这里改为查询全部活跃告警。
  const refIds = Array.isArray(refXid) ? refXid : [refXid]
  const pointRefIds = refIds.filter(id => id != null && /^\d{6,}$/.test(String(id)))
  const queryIds = pointRefIds.length ? pointRefIds : [null]
  const results = await Promise.all(queryIds.map(rid => fetchActiveAlarmsOnce(rid)))
  const seen = new Set()
  const merged = []
  for (const item of results.flat()) {
    const key = item.id != null ? String(item.id) : `${item.time}-${item.source}-${item.message}`
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(item)
  }
  return merged
}

/** 单次查询活跃告警（POST /event/list） */
function fetchActiveAlarmsOnce(refXid) {
  const body = { page: 1, pageSize: 10, status: 1, eventType: 4 }
  if (refXid) body.refXid = refXid
  console.log('[fetchActiveAlarms] 请求:', { url: '/event/list', body })
  return http.post('/event/list', body).then(r => {
    console.log('[fetchActiveAlarms] 原始响应:', r.data)
    const list = r.data?.data?.list || r.data?.data?.rows || r.data?.data || r.data?.list || r.data || []
    const arr = Array.isArray(list) ? list : []
    if (arr.length === 0) {
      console.warn('[fetchActiveAlarms] 响应中无告警数据, 完整响应:', JSON.stringify(r.data))
    }
    console.log(`[fetchActiveAlarms] refXid=${refXid} 总数=${arr.length}`)
    if (arr.length > 0) {
      console.log('[fetchActiveAlarms] 第一条原始字段:', Object.keys(arr[0]))
    }
    return arr.map(e => ({
      id: e.ID || e.id,
      time: e.activeTs || e.activeTime || e.createdAt || e.createTime || e.time || '',
      severity: alarmLevelToSeverity(e.alarmLevel ?? e.level ?? e.severity),
      source: e.source || e.deviceName || e.device || e.alarmSource || e.refName || '',
      message: e.message || e.alarmMsg || e.content || e.desc || '',
      value: e.alarmValue ?? e.value ?? e.curValue ?? null,
      threshold: e.threshold ?? e.alarmThreshold ?? e.limitValue ?? null
    }))
  }).catch(err => {
    console.error('[fetchActiveAlarms] 请求失败:', err.message || err)
    return []
  })
}

/** 每日告警趋势 — POST /event/daily-alarm-count */
export async function fetchDailyAlarmCount(range = '30d') {
  if (MOCK) {
    await sleep(150)
    const points = []
    const now = new Date()
    for (let d = 29; d >= 0; d--) {
      const date = new Date(now)
      date.setDate(date.getDate() - d)
      const month = String(date.getMonth() + 1).padStart(2, '0')
      const day = String(date.getDate()).padStart(2, '0')
      points.push({ time: `${month}-${day}`, value: Math.floor(Math.random() * 12) })
    }
    return { range, points }
  }
  const now = new Date()
  const end = new Date(now)
  end.setDate(end.getDate() + 1)
  const endTs = end.toISOString().slice(0, 10)
  const start = new Date(now)
  start.setDate(start.getDate() - 30)
  const startTs = start.toISOString().slice(0, 10)
  const body = { startTs, endTs }
  return http.post('/event/daily-alarm-count', body).then(r => {
    const data = r.data?.data || r.data || []
    const arr = Array.isArray(data) ? data : []
    // 构建日期→值的映射
    const valueMap = {}
    for (const p of arr) {
      const date = (p.date || p.time || p.ts || '').slice(0, 10)
      valueMap[date] = p.count ?? p.value ?? p.cnt ?? 0
    }
    // 补全30天，缺失的填0（不含 endTs 当天）
    const points = []
    const cur = new Date(startTs)
    while (cur.toISOString().slice(0, 10) < endTs) {
      const d = cur.toISOString().slice(0, 10)
      const month = String(cur.getMonth() + 1).padStart(2, '0')
      const day = String(cur.getDate()).padStart(2, '0')
      points.push({
        time: `${month}-${day}`,
        value: valueMap[d] ?? 0
      })
      cur.setDate(cur.getDate() + 1)
    }
    return { range, points }
  }).catch(err => {
    console.error('[fetchDailyAlarmCount] 请求失败:', err.message || err)
    return { range, points: [] }
  })
}

export async function fetchAlarmHistory(range = '24h') {
  if (MOCK) {
    return Array.from({ length: 20 }, (_, i) => ({
      id: i + 1,
      time: nowMinus(i * 72),
      severity: ['critical', 'major', 'minor', 'warning'][i % 4],
      source: ['冷通道2-温感', '配电室-UPS', '冷通道1-空调', '配电室-支路'][i % 4],
      message: `历史告警事件 #${i + 1}`,
      resolved: i > 5,
      resolvedTime: i > 5 ? nowMinus(i * 72 - 30) : null
    }))
  }
  // POST /event/list 查询历史告警（含已恢复）
  return http.post('/event/list', {
    page: 1,
    pageSize: 50,
    eventType: 4,
  }).then(r => {
    const list = r.data?.data?.list || r.data?.data || r.data?.list || r.data || []
    const arr = Array.isArray(list) ? list : []
    return arr.map(e => ({
      id: e.ID,
      time: e.activeTs,
      severity: alarmLevelToSeverity(e.alarmLevel),
      source: e.message || '',
      message: e.message || '',
      resolved: !!e.closeTs,
      resolvedTime: e.closeTs || null
    }))
  })
}

// ============================================================
// 10. 数据点实时值查询（按 xid）
// ============================================================

function applyMockOverride(xid, base) {
  if (!mockValueOverrides.has(xid)) return base
  const value = mockValueOverrides.get(xid)
  const binary = value === 0 || value === 1 || value === '0' || value === '1'
  return {
    ...base,
    value,
    status: binary ? (Number(value) > 0 ? 'normal' : 'offline') : (base && base.status) || 'normal'
  }
}

/** 单个数据点实时值 */
export async function fetchPointValue(xid) {
  if (MOCK) {
    await sleep(80)
    return applyMockOverride(xid, mockPointValue(xid))
  }
  return fetchPointValues([xid]).then(r => r[xid] || null)
}

/** 批量数据点实时值 — GET /pointValue/realtime/{codes} */
export async function fetchPointValues(xids) {
  if (MOCK) {
    await sleep(120)
    const result = {}
    for (const xid of xids) {
      result[xid] = applyMockOverride(xid, mockPointValue(xid))
    }
    return result
  }
  const codes = xids.map(x => encodeURIComponent(x)).join(',')
  return http.get(`/pointValue/realtime/${codes}`).then(r => {
    const data = r.data?.data || r.data
    // 可能返回 { xid: {value,unit,...} } 或 [{xid, value, unit, ...}]
    if (Array.isArray(data)) {
      const map = {}
      for (const item of data) {
        map[item.xid] = { value: item.value, unit: item.unit || '', status: parsePointStatus(item) }
      }
      return map
    }
    if (typeof data === 'object') {
      const map = {}
      for (const [key, val] of Object.entries(data)) {
        if (typeof val === 'object') {
          map[key] = { value: val.value, unit: val.unit || '', status: parsePointStatus(val) }
        } else {
          map[key] = { value: val, unit: '', status: 'normal' }
        }
      }
      return map
    }
    return {}
  })
}

/** 当前本地时间，格式 YYYY-MM-DD HH:mm:ss（与数据接口约定一致） */
function nowDateTime() {
  const d = new Date()
  const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

/**
 * 写入单点最新值 — POST /pointValue/write（相对 apiBase）
 * 开关类数据点使用 1=开启、0=关闭。
 * @param {string} xid 数据点 xid
 * @param {number|string} value 写入值
 */
export async function writePointValue(xid, value) {
  const targetXid = String(xid == null ? '' : xid).trim()
  if (!targetXid) {
    throw new Error('未绑定开关数据点 xid')
  }
  if (MOCK) {
    await sleep(120)
    mockValueOverrides.set(targetXid, value)
    // 演示联动：AHU 的开关控制点（08）与运行状态点（01）同步，便于界面立即看到控制结果
    const m = /^1101(\d{2})0([18])$/.exec(targetXid)
    if (m) {
      mockValueOverrides.set(`1101${m[1]}0${m[2] === '8' ? '1' : '8'}`, value)
    }
    return { code: 0, data: null, msg: 'ok(mock)' }
  }
  const res = await http.post('/pointValue/write', {
    xid: targetXid,
    value,
    time: nowDateTime(),
  })
  const data = res.data
  if (data && data.code != null && Number(data.code) !== 0) {
    throw new Error(data.msg || '数据点下发失败')
  }
  return data
}

/** 数据点历史数据（趋势图用） — GET /pointValue/history/{code} */
export async function fetchPointHistory(xid, range = '24h') {
  if (MOCK) {
    await sleep(200)
    return mockPointHistory(xid, range)
  }
  const params = {}
  if (range === '24h') params.limit = 1440
  else if (range === '7d') params.limit = 10080
  else if (range === '30d') params.limit = 43200
  return http.get(`/pointValue/history/${encodeURIComponent(xid)}`, { params }).then(r => {
    const data = r.data?.data || r.data
    const raw = data?.points || data || []
    const points = (Array.isArray(raw) ? raw : []).map(p => ({
      time: p.time || p.ts || p.t,
      value: p.value != null ? p.value : p.v
    }))
    if (points.length === 0) {
      console.warn(`[fetchPointHistory] ${xid} 返回空数据, 原始响应:`, r.data)
    }
    return { xid, range, points }
  }).catch(err => {
    console.error(`[fetchPointHistory] ${xid} 请求失败:`, err.message || err)
    throw err
  })
}

/** 解析数据点状态 */
function parsePointStatus(item) {
  if (item.status != null) return typeof item.status === 'number' ? numToStatus(item.status) : item.status
  if (item.state != null) return typeof item.state === 'number' ? numToStatus(item.state) : item.state
  return 'normal'
}
function numToStatus(n) {
  if (n === 2 || n === '2') return 'alarm'
  if (n === 3 || n === '3') return 'offline'
  return 'normal'
}

/** 告警等级转换: alarmLevel(int) → severity(string) */
function alarmLevelToSeverity(level) {
  if (level == null) return 'warning'
  if (level === 1 || level === '1' || level === 'critical') return 'critical'
  if (level === 2 || level === '2' || level === 'major') return 'major'
  if (level === 3 || level === '3' || level === 'minor') return 'minor'
  if (level === 4 || level === '4' || level === 'warning') return 'warning'
  // 字符串直接返回（已经是 severity 格式）
  if (typeof level === 'string') return level.toLowerCase()
  return 'warning'
}

// ============================================================
// Mock 数据生成（根据 xid 特征生成合理模拟值）
// ============================================================

function mockPointValue(xid) {
  // 系统监控类
  if (xid.startsWith('iot_monitor_')) {
    const map = {
      iot_monitor_mem_all:    { value: 16384, unit: 'MB',     status: 'normal' },
      iot_monitor_mem_use:    { value: rand(4000, 8000, 0), unit: 'MB', status: 'normal' },
      iot_monitor_disk_all:   { value: 512000, unit: 'MB',   status: 'normal' },
      iot_monitor_disk_use:   { value: rand(80000, 200000, 0), unit: 'MB', status: 'normal' },
      iot_monitor_system_use: { value: rand(5, 25, 1), unit: '%', status: 'normal' },
      iot_monitor_process_use:{ value: rand(2, 10, 1), unit: '%', status: 'normal' },
      iot_monitor_run_cnt:    { value: rand(20, 80, 0), unit: '', status: 'normal' },
      iot_monitor_ds_cnt:     { value: 31, unit: '', status: 'normal' },
      iot_monitor_dp_cnt:     { value: 735, unit: '', status: 'normal' },
      iot_monitor_pub_cnt:    { value: rand(5, 15, 0), unit: '', status: 'normal' },
      iot_monitor_pp_cnt:     { value: rand(30, 80, 0), unit: '', status: 'normal' },
      iot_monitor_device_cnt: { value: 128, unit: '台', status: 'normal' },
    }
    return map[xid] || { value: rand(0, 100, 0), unit: '', status: 'normal' }
  }

  // ============================================================
  // 楼宇级 + 新子系统（11 暖通 / 12 锅炉 / 13 照明）演示数据
  // ============================================================

  // 楼宇总览聚合点
  if (xid === '10000101') return { value: rand(780, 980, 1), unit: 'kW', status: 'normal' }
  if (xid === '10000104') return { value: rand(780, 980, 1), unit: 'kW', status: 'normal' }
  if (xid === '10000102') return { value: rand(5200, 7800, 0), unit: 'kWh', status: 'normal' }
  if (xid === '10000103') return { value: rand(22, 26, 1), unit: '°C', status: 'normal' }
  if (xid === '10000107') return { value: 5, unit: '个', status: 'normal' }

  // 公共区暖通自控系统 —— 汇总点
  if (xid === '11000101') {
    const v = rand(22, 26.5, 1)
    return { value: v, unit: '°C', status: v >= 28 ? 'alarm' : v >= 26 ? 'warning' : 'normal' }
  }
  if (xid === '11000102') {
    const v = rand(44, 68, 1)
    return { value: v, unit: '%RH', status: v >= 75 ? 'alarm' : v >= 65 ? 'warning' : 'normal' }
  }
  if (xid === '11000103') {
    const v = rand(520, 1050, 0)
    return { value: v, unit: 'ppm', status: v >= 1000 ? 'alarm' : v >= 800 ? 'warning' : 'normal' }
  }
  if (xid === '11000104') return { value: 3, unit: '台', status: 'normal' }
  if (xid === '11000105') return { value: 4, unit: '台', status: 'normal' }
  if (xid === '11000106') return { value: 2, unit: '个', status: 'warning' }

  // 公共区暖通自控系统 —— AHU 机组 1101NNSS
  if (/^1101\d{2}0[1-8]$/.test(xid)) {
    const suffix = parseInt(xid.slice(-2))
    if (suffix === 1) {
      // AHU-1~3 运行、AHU-4 停机，和「运行机组 3 台」的汇总值保持一致
      if (xid === '11010401') return { value: 0, unit: '', status: 'offline' }
      return { value: 1, unit: '', status: 'normal' }
    }
    if (suffix === 2) {
      // AHU-2# 送风温度偏低，和演示告警数据保持一致
      if (xid === '11010202') return { value: 16.8, unit: '°C', status: 'warning' }
      return { value: rand(16, 20, 1), unit: '°C', status: 'normal' }
    }
    if (suffix === 3) return { value: rand(25, 29, 1), unit: '°C', status: 'normal' }
    if (suffix === 4) return { value: rand(35, 50, 1), unit: 'Hz', status: 'normal' }
    if (suffix === 5) return { value: rand(45, 90, 0), unit: '%', status: 'normal' }
    if (suffix === 6) return { value: rand(80, 240, 0), unit: 'Pa', status: 'normal' }
    if (suffix === 7) {
      const alarm = xid === '11010207'
      return { value: alarm ? 1 : 0, unit: '', status: alarm ? 'alarm' : 'normal' }
    }
    if (suffix === 8) {
      // 开关控制点：初始状态与运行状态点保持一致（AHU-4 停机）
      if (xid === '11010408') return { value: 0, unit: '', status: 'offline' }
      return { value: 1, unit: '', status: 'normal' }
    }
  }

  // 蒸汽锅炉系统 —— 汇总点
  if (xid === '12000101') {
    const v = rand(0.95, 1.2, 2)
    return { value: v, unit: 'MPa', status: v >= 1.25 ? 'alarm' : v >= 1.15 ? 'warning' : 'normal' }
  }
  if (xid === '12000102') {
    const v = rand(175, 200, 1)
    return { value: v, unit: '°C', status: v >= 205 ? 'alarm' : v >= 195 ? 'warning' : 'normal' }
  }
  if (xid === '12000103') {
    const v = rand(88, 108, 1)
    return { value: v, unit: '°C', status: v >= 110 ? 'alarm' : v >= 105 ? 'warning' : 'normal' }
  }
  if (xid === '12000104') return { value: rand(90, 170, 1), unit: 'Nm³/h', status: 'normal' }
  if (xid === '12000105') return { value: 1, unit: '个', status: 'warning' }
  if (xid === '12000106') return { value: 2, unit: '台', status: 'normal' }
  if (xid === '12000107') return { value: rand(88, 94, 1), unit: '%', status: 'normal' }

  // 蒸汽锅炉系统 —— 锅炉机组 1201NNSS
  if (/^1201\d{2}0[1-7]$/.test(xid)) {
    const suffix = parseInt(xid.slice(-2))
    if (suffix === 1) return { value: Math.random() > 0.1 ? 1 : 0, unit: '', status: 'normal' }
    if (suffix === 2) {
      // 1#锅炉压力偏高，和演示告警数据保持一致
      if (xid === '12010102') return { value: 1.22, unit: 'MPa', status: 'warning' }
      const v = rand(0.9, 1.22, 2)
      return { value: v, unit: 'MPa', status: v >= 1.25 ? 'alarm' : v >= 1.15 ? 'warning' : 'normal' }
    }
    if (suffix === 3) return { value: rand(175, 198, 1), unit: '°C', status: 'normal' }
    if (suffix === 4) return { value: rand(45, 75, 0), unit: '%', status: 'normal' }
    if (suffix === 5) return { value: Math.random() > 0.1 ? 1 : 0, unit: '', status: 'normal' }
    if (suffix === 6) return { value: rand(90, 170, 1), unit: 'Nm³/h', status: 'normal' }
    if (suffix === 7) {
      const alarm = xid === '12010107'
      return { value: alarm ? 1 : 0, unit: '', status: alarm ? 'alarm' : 'normal' }
    }
  }

  // 智能照明系统 —— 汇总点
  if (xid === '13000101') return { value: rand(26, 38, 1), unit: 'kW', status: 'normal' }
  if (xid === '13000102') return { value: 5, unit: '路', status: 'normal' }
  if (xid === '13000103') return { value: rand(180, 260, 1), unit: 'kWh', status: 'normal' }
  if (xid === '13000104') return { value: 6, unit: '路', status: 'normal' }
  if (xid === '13000105') return { value: rand(18, 32, 1), unit: '%', status: 'normal' }
  if (xid === '13000106') return { value: 0, unit: '个', status: 'normal' }

  // 智能照明系统 —— 区域回路 1301NNSS
  if (/^1301\d{2}0[1-5]$/.test(xid)) {
    const suffix = parseInt(xid.slice(-2))
    if (suffix === 1) {
      // 5 个回路开启、室外景观关闭，和「开启回路 5 路」的汇总值保持一致
      if (xid === '13010601') return { value: 0, unit: '', status: 'offline' }
      return { value: 1, unit: '', status: 'normal' }
    }
    if (suffix === 2) {
      if (xid === '13010602') return { value: 0, unit: '%', status: 'offline' }
      return { value: rand(55, 100, 0), unit: '%', status: 'normal' }
    }
    if (suffix === 3) {
      if (xid === '13010603') return { value: 0, unit: 'kW', status: 'offline' }
      return { value: rand(1, 5, 2), unit: 'kW', status: 'normal' }
    }
    if (suffix === 4) return { value: rand(12, 48, 1), unit: 'kWh', status: 'normal' }
    if (suffix === 5) return { value: 0, unit: '', status: 'normal' }
  }

  // ============================================================
  // 网络机房动环系统（按 SNMP_全量数据点 CSV 的 08xxxx 点位）
  // ============================================================
  // 扩展 UPS 主机（1409NNSS）映射到 080501SS，用于多台 UPS 演示
  const netUpsMatch = xid.match(/^1409\d{2}(\d{2})$/)
  const netUpsXid = netUpsMatch ? `080501${netUpsMatch[1]}` : xid

  // 通讯状态：DAM / UPS 主机 / UPS 输出电量仪
  if (['08110100', '08050100', '08130100'].includes(netUpsXid)) {
    return { value: 1, unit: '', status: 'normal' }
  }
  if (xid === '08000001' || xid === '08000011') return { value: 1, unit: '', status: 'normal' }

  // 机房环境安全：烟感、漏水（1=正常，0=报警）
  if (xid === '08120103') return { value: 1, unit: '', status: 'normal' }
  if (xid === '08120203') return { value: 1, unit: '', status: 'normal' }
  if (xid === '08030103') return { value: 0, unit: '', status: 'alarm' }
  if (xid === '08030203') return { value: 1, unit: '', status: 'normal' }
  // 动态新增的烟雾/漏水传感器演示占位点
  if (/^1410\d{2}01$/.test(xid) || /^1411\d{2}01$/.test(xid)) {
    return { value: 1, unit: '', status: 'normal' }
  }

  // UPS 主机模拟量 08050101 ~ 08050139
  if (/^080501\d{2}$/.test(netUpsXid)) {
    const suffix = Number(netUpsXid.slice(-2))
    if ([1, 2, 3, 11, 12, 13].includes(suffix)) return { value: rand(375, 390, 1), unit: 'V', status: 'normal' }
    if ([4, 5, 6, 14, 15, 16].includes(suffix)) return { value: rand(10, 20, 2), unit: 'A', status: 'normal' }
    if ([7, 17, 38].includes(suffix)) return { value: 50, unit: 'Hz', status: 'normal' }
    if ([8, 9, 10].includes(suffix)) return { value: rand(0.95, 1, 3), unit: '', status: 'normal' }
    if ([18, 19, 20].includes(suffix)) return { value: rand(3.2, 4.5, 2), unit: 'kVA', status: 'normal' }
    if ([21, 22, 23].includes(suffix)) return { value: rand(2.8, 4, 2), unit: 'kW', status: 'normal' }
    if ([24, 25, 26].includes(suffix)) return { value: rand(35, 65, 1), unit: '%', status: 'normal' }
    if (suffix === 27) return { value: rand(22, 27, 1), unit: '°C', status: 'normal' }
    if ([28, 29].includes(suffix)) return { value: rand(425, 440, 1), unit: 'V', status: 'normal' }
    if ([30, 31].includes(suffix)) return { value: rand(1, 6, 2), unit: 'A', status: 'normal' }
    if (suffix === 32) return { value: rand(24, 29, 1), unit: '°C', status: 'normal' }
    if (suffix === 33) return { value: rand(85, 120, 0), unit: 'min', status: 'normal' }
    if (suffix === 34) return { value: rand(88, 99, 1), unit: '%', status: 'normal' }
    if ([35, 36, 37].includes(suffix)) return { value: rand(220, 230, 1), unit: 'V', status: 'normal' }
    if (suffix === 39) return { value: 1, unit: '', status: 'normal' }
  }
  // UPS 状态位 08050140 ~ 080501C9（1=正常，0=告警）
  if (/^080501(40|[4-9][0-9]|[A-C][0-9A-F])$/.test(netUpsXid)) {
    return { value: 1, unit: '', status: 'normal' }
  }

  // UPS 输出电量仪 08130101 ~ 08130129
  if (/^081301\d{2}$/.test(xid)) {
    const suffix = Number(xid.slice(-2))
    if ([1, 2, 3].includes(suffix)) return { value: rand(220, 230, 1), unit: 'V', status: 'normal' }
    if ([4, 5, 6].includes(suffix)) return { value: rand(375, 390, 1), unit: 'V', status: 'normal' }
    if ([7, 8, 9].includes(suffix)) return { value: rand(15, 25, 2), unit: 'A', status: 'normal' }
    if ([10, 11, 12].includes(suffix)) return { value: rand(3.5, 4.5, 2), unit: 'kW', status: 'normal' }
    if (suffix === 13) return { value: rand(10.5, 13.5, 2), unit: 'kW', status: 'normal' }
    if ([14, 15, 16].includes(suffix)) return { value: rand(0.8, 1.5, 2), unit: 'kvar', status: 'normal' }
    if (suffix === 17) return { value: rand(2.5, 4, 2), unit: 'kvar', status: 'normal' }
    if ([18, 19, 20].includes(suffix)) return { value: rand(0.94, 0.99, 3), unit: '', status: 'normal' }
    if ([21, 22, 23].includes(suffix)) return { value: rand(4, 5, 2), unit: 'kVA', status: 'normal' }
    if (suffix === 24) return { value: rand(12, 15, 2), unit: 'kVA', status: 'normal' }
    if (suffix === 25) return { value: 50, unit: 'Hz', status: 'normal' }
    if ([26, 27, 28, 29].includes(suffix)) return { value: rand(9000, 30000, 1), unit: suffix <= 27 ? 'kWh' : 'kvarh', status: 'normal' }
  }

  // 事件统计 08000002 ~ 08000010
  if (/^080000(0[2-9]|10)$/.test(xid)) {
    const map = {
      '02': 1, '03': 0, '04': 1, '05': 1,
      '06': 0, '07': 0, '08': 0, '09': 1, '10': 9
    }
    const val = map[xid.slice(-2)]
    return { value: val, unit: '', status: 'normal' }
  }

  // 系统时间 / 平台信息 08000012 ~ 08000024
  if (/^080000(1[2-9]|2[0-4])$/.test(xid)) {
    const suffix = Number(xid.slice(-2))
    const now = new Date()
    if (suffix === 12) return { value: now.getFullYear(), unit: '', status: 'normal' }
    if (suffix === 13) return { value: now.getMonth() + 1, unit: '', status: 'normal' }
    if (suffix === 14) return { value: now.getDate(), unit: '', status: 'normal' }
    if (suffix === 15) return { value: now.getHours(), unit: '', status: 'normal' }
    if (suffix === 16) return { value: now.getMinutes(), unit: '', status: 'normal' }
    if (suffix === 17) return { value: now.getSeconds(), unit: '', status: 'normal' }
    if (suffix === 18) return { value: now.getDay(), unit: '', status: 'normal' }
    if (suffix === 19) return { value: 12, unit: '条', status: 'normal' }
    if (suffix === 20) return { value: 3, unit: '条', status: 'normal' }
    if (suffix === 21) return { value: 1, unit: '个', status: 'normal' }
    if (suffix === 22) return { value: 5, unit: '封', status: 'normal' }
    if (suffix === 23) return { value: 28.5, unit: '元', status: 'normal' }
    if (suffix === 24) return { value: rand(70, 90, 0), unit: '%', status: 'normal' }
  }

  // ============================================================
  // 旧网络机房点表（1400/1401/1402...）保留给楼宇总览等旧配置使用
  // ============================================================
  if (xid === '14000106') return { value: 7, unit: '台', status: 'normal' }
  if (xid === '14000107') return { value: 4, unit: '个', status: 'normal' }
  if (xid === '14000108') return { value: 2, unit: '个', status: 'normal' }

  // 扩展 UPS 主机（1409NNSS）映射到 1401 主机摘要点，便于复用 mock 规则
  const extUpsMatch = xid.match(/^1409\d{2}(\d{2})$/)
  const upsXid = extUpsMatch ? `140101${extUpsMatch[1]}` : xid

  // 采集通讯状态（1=正常，0=告警）
  if (['14010101', '14020101', '14030101', '14040100', '14050100'].includes(upsXid)) {
    return { value: 1, unit: '', status: 'normal' }
  }

  // 机房环境安全：烟感、漏水（1=正常，0=报警）
  if (xid === '14030102') return { value: 1, unit: '', status: 'normal' }
  if (xid === '14030103') return { value: 1, unit: '', status: 'normal' }
  if (xid === '14030104') return { value: 0, unit: '', status: 'alarm' }
  if (xid === '14030105') return { value: 1, unit: '', status: 'normal' }

  // UPS 主机模拟量 14010102 ~ 14010140 与状态位 14010201 ~ 14010287
  if (/^140101\d{2}$/.test(upsXid)) {
    const suffix = Number(upsXid.slice(-2))
    if (suffix === 1) return { value: 1, unit: '', status: 'normal' }
    if ([2, 3, 4, 12, 13, 14, 36, 37, 38].includes(suffix)) {
      return { value: rand(220, 230, 1), unit: 'V', status: 'normal' }
    }
    if ([8, 18, 39].includes(suffix)) return { value: 50, unit: 'Hz', status: 'normal' }
    if ([5, 6, 7, 15, 16, 17].includes(suffix)) {
      return { value: rand(10, 20, 2), unit: 'A', status: 'normal' }
    }
    if ([31, 32].includes(suffix)) return { value: rand(1, 6, 2), unit: 'A', status: 'normal' }
    if ([9, 10, 11].includes(suffix)) return { value: rand(0.95, 1, 3), unit: '', status: 'normal' }
    if ([19, 20, 21].includes(suffix)) return { value: rand(3.2, 4.5, 2), unit: 'kVA', status: 'normal' }
    if ([22, 23, 24].includes(suffix)) return { value: rand(2.8, 4, 2), unit: 'kW', status: 'normal' }
    if ([25, 26, 27].includes(suffix)) return { value: rand(35, 65, 1), unit: '%', status: 'normal' }
    if (suffix === 28) return { value: rand(22, 27, 1), unit: '°C', status: 'normal' }
    if ([29, 30].includes(suffix)) return { value: rand(425, 440, 1), unit: 'V', status: 'normal' }
    if (suffix === 33) return { value: rand(24, 29, 1), unit: '°C', status: 'normal' }
    if (suffix === 34) return { value: rand(85, 120, 0), unit: 'min', status: 'normal' }
    if (suffix === 35) return { value: rand(88, 99, 1), unit: '%', status: 'normal' }
    if (suffix === 40) return { value: 1, unit: '', status: 'normal' }
  }
  if (/^140102\d{2}$/.test(xid)) {
    const bit = Number(xid.slice(-2))
    // 演示一条 UPS 状态位告警：23 号“风扇故障”
    const alarm = bit === 23
    return { value: alarm ? 0 : 1, unit: '', status: alarm ? 'alarm' : 'normal' }
  }

  // UPS 输出电量仪 14020101 ~ 14020130
  if (/^140201\d{2}$/.test(xid)) {
    const suffix = Number(xid.slice(-2))
    if (suffix === 1) return { value: 1, unit: '', status: 'normal' }
    if ([2, 3, 4].includes(suffix)) return { value: rand(220, 230, 1), unit: 'V', status: 'normal' }
    if ([5, 6, 7].includes(suffix)) return { value: rand(375, 390, 1), unit: 'V', status: 'normal' }
    if ([8, 9, 10].includes(suffix)) return { value: rand(15, 25, 2), unit: 'A', status: 'normal' }
    if ([11, 12, 13].includes(suffix)) return { value: rand(3.5, 4.5, 2), unit: 'kW', status: 'normal' }
    if (suffix === 14) return { value: rand(10.5, 13.5, 2), unit: 'kW', status: 'normal' }
    if ([15, 16, 17].includes(suffix)) return { value: rand(0.8, 1.5, 2), unit: 'kvar', status: 'normal' }
    if (suffix === 18) return { value: rand(2.5, 4, 2), unit: 'kvar', status: 'normal' }
    if ([19, 20, 21].includes(suffix)) return { value: rand(0.94, 0.99, 3), unit: '', status: 'normal' }
    if ([22, 23, 24].includes(suffix)) return { value: rand(4, 5, 2), unit: 'kVA', status: 'normal' }
    if (suffix === 25) return { value: rand(12, 15, 2), unit: 'kVA', status: 'normal' }
    if (suffix === 26) return { value: 50, unit: 'Hz', status: 'normal' }
    if ([27, 28, 29, 30].includes(suffix)) return { value: rand(9000, 30000, 1), unit: suffix <= 28 ? 'kWh' : 'kvarh', status: 'normal' }
  }

  // 空调设备（1406NN01 运行状态；02 回风温度；03 送风温度；04 设定温度；05 回风湿度；06 告警）
  if (/^1406\d{4}$/.test(xid)) {
    const suffix = Number(xid.slice(-2))
    if (suffix === 1) return { value: 1, unit: '', status: 'normal' }
    if (suffix === 2) return { value: rand(25, 30, 1), unit: '°C', status: 'normal' }
    if (suffix === 3) return { value: rand(15, 19, 1), unit: '°C', status: 'normal' }
    if (suffix === 4) return { value: rand(22, 24, 1), unit: '°C', status: 'normal' }
    if (suffix === 5) return { value: rand(45, 60, 1), unit: '%', status: 'normal' }
    if (suffix === 6) return { value: 0, unit: '', status: 'normal' }
  }

  // 温湿度传感器（1407NN01 设备状态；02 温度；03 湿度）
  if (/^1407\d{4}$/.test(xid)) {
    const suffix = Number(xid.slice(-2))
    if (suffix === 1) return { value: 1, unit: '', status: 'normal' }
    if (suffix === 2) return { value: rand(21, 27, 1), unit: '°C', status: 'normal' }
    if (suffix === 3) return { value: rand(40, 60, 1), unit: '%', status: 'normal' }
  }

  // 数据机房温湿度传感器（1412NN01 设备状态；02 温度；03 湿度）
  if (/^1412\d{4}$/.test(xid)) {
    const suffix = Number(xid.slice(-2))
    if (suffix === 1) return { value: 1, unit: '', status: 'normal' }
    if (suffix === 2) return { value: rand(22, 26, 1), unit: '°C', status: 'normal' }
    if (suffix === 3) return { value: rand(45, 55, 1), unit: '%RH', status: 'normal' }
  }
  // 数据机房告警数量占位点（楼宇总览子系统卡片）
  if (xid === '14129901') return { value: 0, unit: '个', status: 'normal' }

  // 氢气传感器（1408NN01 设备状态；02 氢气浓度）
  if (/^1408\d{4}$/.test(xid)) {
    const suffix = Number(xid.slice(-2))
    if (suffix === 1) return { value: 1, unit: '', status: 'normal' }
    if (suffix === 2) return { value: rand(5, 30, 0), unit: 'ppm', status: 'normal' }
  }

  // 事件统计 14040101 ~ 14040110（旧点表，保留给楼宇总览等旧配置）
  if (/^140401\d{2}$/.test(xid)) {
    const map = {
      '01': 1, '02': 0, '03': 1, '04': 1, '05': 0,
      '06': 0, '07': 0, '08': 1, '09': 9, '10': 1
    }
    const suffix = xid.slice(-2)
    if (map[suffix] != null) return { value: map[suffix], unit: '', status: 'normal' }
  }

  // 系统时间 + 采集平台统计 14050101 ~ 14050113
  if (/^140501\d{2}$/.test(xid)) {
    const suffix = Number(xid.slice(-2))
    const now = new Date()
    if (suffix === 1) return { value: now.getFullYear(), unit: '', status: 'normal' }
    if (suffix === 2) return { value: now.getMonth() + 1, unit: '', status: 'normal' }
    if (suffix === 3) return { value: now.getDate(), unit: '', status: 'normal' }
    if (suffix === 4) return { value: now.getHours(), unit: '', status: 'normal' }
    if (suffix === 5) return { value: now.getMinutes(), unit: '', status: 'normal' }
    if (suffix === 6) return { value: now.getSeconds(), unit: '', status: 'normal' }
    if (suffix === 7) return { value: now.getDay(), unit: '', status: 'normal' }
    if (suffix === 8) return { value: 12, unit: '条', status: 'normal' }
    if (suffix === 9) return { value: 3, unit: '条', status: 'normal' }
    if (suffix === 10) return { value: 1, unit: '个', status: 'normal' }
    if (suffix === 11) return { value: 5, unit: '封', status: 'normal' }
    if (suffix === 12) return { value: 28.5, unit: '元', status: 'normal' }
    if (suffix === 13) return { value: rand(70, 90, 0), unit: '%', status: 'normal' }
  }

  // 温度数据点 (xid 倒数第2位为2，或末尾为2表示温度；末尾为1表示湿度)
  // 实际上从数据可知：xid 末尾 02=温度, 01=湿度
  const isTemperature = xid.endsWith('02') || xid.endsWith('2') && xid.length > 4
  const isHumidity    = xid.endsWith('01') || xid.endsWith('1') && xid.length > 4

  // 温度/湿度传感器
  if (isTemperature && (xid.includes('0224') || xid.includes('0225') || xid.includes('0226') ||
      xid.includes('0227') || xid.includes('0228') || xid.includes('0229') ||
      xid.includes('0230') || xid.includes('0231') || xid.includes('0232') || xid.includes('0233'))) {
    const temp = rand(20, 30, 1)
    const status = temp > 27 ? 'warning' : temp > 30 ? 'alarm' : 'normal'
    return { value: temp, unit: '°C', status }
  }
  if (isHumidity && (xid.includes('0224') || xid.includes('0225') || xid.includes('0226') ||
      xid.includes('0227') || xid.includes('0228') || xid.includes('0229') ||
      xid.includes('0230') || xid.includes('0231') || xid.includes('0232') || xid.includes('0233'))) {
    return { value: rand(42, 58, 1), unit: '%RH', status: 'normal' }
  }

  // 机房温度/湿度最大值
  if (xid === '00020002') return { value: rand(24, 29, 1), unit: '°C', status: 'normal' }
  if (xid === '00020001') return { value: rand(46, 55, 1), unit: '%RH', status: 'normal' }

  // 空调数据点 (01/02/03 07xxNN)
  if (xid.match(/^0[123]07/)) {
    const suffix = parseInt(xid.slice(-2))
    // 开关机 (01)
    if (suffix === 1) return { value: Math.random() > 0.15 ? 1 : 0, unit: '', status: Math.random() > 0.15 ? 'normal' : 'offline' }
    // 设定回风温度 (02)
    if (suffix === 2) return { value: rand(22, 26, 1), unit: '°C', status: 'normal' }
    // 设定回风湿度 (03)
    if (suffix === 3) return { value: rand(45, 55, 1), unit: '%', status: 'normal' }
    // 回风温度值 (04)
    if (suffix === 4) return { value: rand(26, 30, 1), unit: '°C', status: 'normal' }
    // 回风湿度值 (05)
    if (suffix === 5) return { value: rand(45, 55, 1), unit: '%', status: 'normal' }
    // 送风温度测量值 (06)
    if (suffix === 6) return { value: rand(18, 22, 1), unit: '°C', status: 'normal' }
    // 送风湿度测量值 (07)
    if (suffix === 7) return { value: rand(45, 52, 1), unit: '%', status: 'normal' }
    // 室内风机转速 (08)
    if (suffix === 8) return { value: rand(60, 95, 0), unit: '%', status: 'normal' }
    // 默认
    return { value: rand(0, 100, 1), unit: '', status: 'normal' }
  }

  // UPS 数据点 (040502xx, 040504xx, 040506xx) — 01~23
  if (xid.match(/^04050[246]/)) {
    const suffix = parseInt(xid.slice(-2))
    if (suffix >= 1 && suffix <= 3)   return { value: rand(218, 222, 1), unit: 'V', status: 'normal' }   // 输入A/B/C相电压
    if (suffix === 4)                  return { value: rand(49.8, 50.2, 1), unit: 'Hz', status: 'normal' } // 输入频率
    if (suffix >= 5 && suffix <= 7)   return { value: rand(218, 222, 1), unit: 'V', status: 'normal' }   // 输出A/B/C相电压
    if (suffix === 8)                  return { value: rand(49.8, 50.2, 1), unit: 'Hz', status: 'normal' } // 输出频率
    if (suffix >= 9 && suffix <= 11)  return { value: rand(30, 50, 1), unit: 'A', status: 'normal' }     // 输出A/B/C相电流
    if (suffix >= 12 && suffix <= 14) return { value: rand(35, 55, 1), unit: '%', status: 'normal' }     // 输出A/B/C相负载率
    if (suffix === 15 || suffix === 16) return { value: rand(430, 450, 1), unit: 'V', status: 'normal' } // 正/负组电池电压
    if (suffix === 17) return { value: rand(70, 95, 1), unit: '%', status: 'normal' }     // 电池容量率
    if (suffix === 18) return { value: rand(40, 90, 0), unit: 'min', status: 'normal' }   // 电池后备时间
    if (suffix === 19) return { value: rand(22, 28, 1), unit: '°C', status: 'normal' }    // 电池温度
    if (suffix === 20) return { value: rand(24, 32, 1), unit: '°C', status: 'normal' }    // 环境温度
    if (suffix >= 21 && suffix <= 23) return { value: rand(80, 130, 1), unit: 'kW', status: 'normal' }  // 输出A/B/C相有功功率
    if (suffix === 24) return { value: rand(0.92, 0.99, 2), unit: '', status: 'normal' }   // 输出功率因数(PF)
    if (suffix === 25) return { value: rand(88, 96, 1), unit: '%', status: 'normal' }       // 效率
    return { value: rand(0, 100, 1), unit: '', status: 'normal' }
  }

  // PDU/配电柜数据点 (040601xx, 040603xx, 040605xx, 040607xx) — 01~19
  if (xid.match(/^04060[1357]/)) {
    const suffix = parseInt(xid.slice(-2))
    if (suffix >= 1 && suffix <= 3)  return { value: rand(218, 222, 1), unit: 'V', status: 'normal' }   // A/B/C相电压
    if (suffix === 4)  return { value: rand(0, 5, 1), unit: 'V', status: 'normal' }     // 零地电压
    if (suffix >= 5 && suffix <= 7)  return { value: rand(378, 382, 1), unit: 'V', status: 'normal' }   // AB/BC/CA线电压
    if (suffix >= 8 && suffix <= 10) return { value: rand(150, 260, 1), unit: 'A', status: 'normal' }   // A/B/C相电流
    if (suffix === 11) return { value: rand(20, 80, 1), unit: 'A', status: 'normal' }   // 零线电流
    if (suffix === 12) return { value: rand(110, 160, 1), unit: 'kW', status: 'normal' }  // 有功总功率
    if (suffix === 13) return { value: rand(15, 35, 1), unit: 'kvar', status: 'normal' }  // 无功总功率
    if (suffix === 14) return { value: rand(115, 165, 1), unit: 'kVA', status: 'normal' } // 总视在功率
    if (suffix === 15) return { value: rand(0.92, 0.98, 2), unit: '', status: 'normal' }  // 总功率因数
    if (suffix === 16) return { value: rand(49.8, 50.2, 1), unit: 'Hz', status: 'normal' } // 电网频率
    if (suffix === 17) return { value: rand(0, 3, 1), unit: '%', status: 'normal' }        // 电压不平衡率
    if (suffix === 18) return { value: rand(0, 5, 1), unit: '%', status: 'normal' }        // 电流不平衡率
    if (suffix === 19) return { value: rand(10000, 50000, 0), unit: 'kWh', status: 'normal' } // 正向有功总电能
    return { value: rand(0, 200, 1), unit: '', status: 'normal' }
  }

  // 精密配电柜回路 (010801xx, 020801xx, 030801xx)
  if (xid.match(/^0[123]0801/)) {
    return {
      value: { current: rand(5, 25, 1), power: rand(1, 5.5, 2), pf: rand(0.85, 0.99, 2) },
      unit: '', status: 'normal'
    }
  }

  // 烟雾探测器 (0101xx01, 0201xx01, 0301xx01)
  if (xid.match(/^0[123]01[34][0-9]01$/) || xid.match(/^0[123]01[34][0-9]02$/)) {
    const smokeVal = rand(20, 70, 1); return { value: smokeVal, unit: '', status: smokeVal > 50 ? 'alarm' : 'normal' }
  }

  // 水浸传感器 (0103xx0x, 0203xx0x, 0303xx0x)
  if (xid.match(/^0[123]03/)) {
    const waterVal = Math.random() > 0.85 ? 1 : 0; return { value: waterVal, unit: '', status: waterVal >= 1 ? 'alarm' : 'normal' }
  }

  // PUE 能效数据点 (00060001=PUE, 00060002=总功率, 00060003=IT功率)
  if (xid === '00060001') return { value: rand(1.2, 2.1, 2), unit: '', status: 'normal' }   // PUE
  if (xid === '00060002') return { value: rand(130, 170, 1), unit: 'kW', status: 'normal' } // 总功率
  if (xid === '00060003') return { value: rand(90, 120, 1), unit: 'kW', status: 'normal' }  // IT功率

  // 区域告警聚合点
  if (xid.match(/^0[1234]040000$/)) {
    return { value: '正常', unit: '', status: 'normal' }
  }

  // 设备统计: 在线/离线/告警数量 (0x040001/02/03)
  if (xid.match(/^0[1234]04000[123]$/)) {
    const suffix = parseInt(xid.slice(-2))
    const area = xid.slice(0, 2)  // '01','02','03','04'
    const isPowerRoom = area === '04'
    if (suffix === 1) {
      // 在线设备数: 冷通道 ~30, 配电室 7
      return { value: isPowerRoom ? 7 : rand(30, 32, 0), unit: '台', status: 'normal' }
    }
    if (suffix === 2) {
      // 离线设备数: 配电室 0, 冷通道 0-2
      return { value: isPowerRoom ? 0 : rand(0, 2, 0), unit: '台', status: 'normal' }
    }
    if (suffix === 3) {
      // 告警个数: 配电室 0, 冷通道 0-3
      return { value: isPowerRoom ? 0 : rand(0, 3, 0), unit: '个', status: 'normal' }
    }
  }

  // 默认
  return { value: rand(0, 100, 1), unit: '', status: 'normal' }
}

function mockPointHistory(xid, range) {
  const minutes = range === '7d' ? 10080 : range === '30d' ? 43200 : 1440
  let base, amplitude

  // 新子系统趋势数据
  if (xid === '10000104')            { base = 880; amplitude = 60 }      // 楼宇总功率
  else if (xid === '11000101')       { base = 24; amplitude = 2.5 }      // 公共区温度
  else if (xid === '11000102')       { base = 52; amplitude = 5 }        // 公共区湿度
  else if (xid === '11000103')       { base = 700; amplitude = 100 }     // 公共区 CO₂
  else if (xid === '12000101')       { base = 1.05; amplitude = 0.08 }   // 蒸汽压力
  else if (xid === '12000102')       { base = 185; amplitude = 8 }       // 蒸汽温度
  else if (xid === '12000104')       { base = 130; amplitude = 20 }      // 燃气流量
  else if (xid === '13000101')       { base = 32; amplitude = 6 }        // 照明功率
  else if (xid === '14020114')       { base = 12; amplitude = 3 }        // 网络机房 UPS 输出有功功率（旧点表）
  else if (xid === '08130113')       { base = 12; amplitude = 3 }        // 网络机房 UPS 输出总功率（新点表）
  else if (/^1412\d{2}02$/.test(xid)) { base = 24; amplitude = 2 }       // 数据机房温度
  else if (/^1412\d{2}03$/.test(xid)) { base = 50; amplitude = 5 }       // 数据机房湿度
  // 原有动环数据
  else if (xid.match(/^0[123]0224/))     { base = 24; amplitude = 3 }   // 温度
  else if (xid.match(/^0[123]0224/)) { base = 50; amplitude = 5 }  // 湿度
  else if (xid.match(/^04050[246]/)) { base = 45; amplitude = 10 } // UPS 负载率
  else if (xid.match(/^04060[1357]/)) { base = 140; amplitude = 15 } // 功率
  else                               { base = 50; amplitude = 10 }

  const decimals = xid === '12000101' ? 2 : xid === '14020114' || xid === '08130113' ? 2 : xid === '11000103' ? 0 : (range === '7d' ? 0 : 1)

  return {
    xid,
    range,
    points: genTrend(minutes, base, amplitude, decimals)
  }
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms))
}
