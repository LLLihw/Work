/**
 * 动环监控系统 - REST API 接口层
 * 所有数据从 REST API 获取，支持实时值和历史值查询
 *
 * 后端接口就绪后，将 MOCK 设为 false 即可切换到真实 API。
 * 每个函数签名保持不变，mock 返回的数据结构与真实 API 完全一致。
 */

import axios from 'axios'

const MOCK = true
const BASE = '/api'

const http = axios.create({
  baseURL: BASE,
  timeout: 10000
})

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
      mode: i === 1 ? '旁路模式' : '在线模式',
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
      mode: '在线模式',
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
// 9. 告警数据
// ============================================================
export async function fetchActiveAlarms() {
  if (MOCK) {
    await sleep(200)
    return [
      { id: 1, time: nowMinus(5), severity: 'critical', source: '冷通道2-温感B12', message: '温度越限 28.5°C', value: '28.5°C', threshold: '27°C' },
      { id: 2, time: nowMinus(15), severity: 'major', source: '配电室-UPS', message: 'UPS电池电压偏低', value: '428V', threshold: '430V' },
      { id: 3, time: nowMinus(30), severity: 'minor', source: '冷通道1-精密空调1#', message: '回风温度偏高', value: '29.2°C', threshold: '29°C' },
      { id: 4, time: nowMinus(45), severity: 'critical', source: '冷通道2-漏水绳左', message: '检测到漏水', value: '报警', threshold: '干燥' },
      { id: 5, time: nowMinus(60), severity: 'minor', source: '配电室-支路5', message: '电流越上限', value: '48.2A', threshold: '45A' },
      { id: 6, time: nowMinus(120), severity: 'warning', source: '冷通道3-温感C05', message: '传感器通信延迟', value: '超时', threshold: '3s' }
    ]
  }
  return http.get('/alarms/active').then(r => r.data)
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
  return http.get('/alarms/history', { params: { range } }).then(r => r.data)
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms))
}
