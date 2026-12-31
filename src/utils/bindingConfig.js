/**
 * 绑点配置的通用模型与工具
 *
 * 页面/区块/绑定都由配置驱动，这里自动遍历绑定对象，找出所有可编辑的绑点字段：
 *   - binding.xid（非 _ 开头的特殊占位 xid）
 *   - binding.config 下的 xxxXid 字符串字段（跳过 refXid/refXids）
 *   - binding.config 下嵌套对象中的数字 xid（如 phases.a / phases.b / phases.c）
 *   - alarm-list 绑定的告警过滤 refXid（单值）或 refXids（数组）
 *
 * 用户在配置页修改 xid 后，只保存相对内置默认值有差异的字段：
 *   bindings[pageCode].sections[sectionCode].bindings[index] = { xid?, config? }
 * registry 加载页面时把这些覆盖深合并到内置默认绑点上。
 */

export function isPlainObject(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v)
}

export function deepClone(v) {
  if (v === undefined) return undefined
  if (v === null || typeof v !== 'object') return v
  if (Array.isArray(v)) return v.map(deepClone)
  const out = {}
  for (const key of Object.keys(v)) out[key] = deepClone(v[key])
  return out
}

export function getByPath(obj, path) {
  let cur = obj
  for (const key of path) {
    if (cur == null || typeof cur !== 'object') return undefined
    cur = cur[key]
  }
  return cur
}

export function setByPath(obj, path, value) {
  if (!path || path.length === 0) return
  let cur = obj
  for (let i = 0; i < path.length - 1; i++) {
    const key = path[i]
    if (!isPlainObject(cur[key])) cur[key] = {}
    cur = cur[key]
  }
  cur[path[path.length - 1]] = value
}

/** 深合并覆盖（对象递归合并，数组/原始值直接替换） */
export function deepMergeInto(target, source) {
  if (!isPlainObject(source)) return target
  for (const [key, val] of Object.entries(source)) {
    if (isPlainObject(val) && isPlainObject(target[key])) {
      deepMergeInto(target[key], val)
    } else if (isPlainObject(val)) {
      target[key] = deepClone(val)
    } else if (Array.isArray(val)) {
      target[key] = deepClone(val)
    } else {
      target[key] = val
    }
  }
  return target
}

/** 将 bindings 覆盖应用到一份页面配置（原地修改） */
export function applyOverridesToPage(page, overrides) {
  if (!page || !isPlainObject(overrides) || !isPlainObject(overrides.sections)) return page
  for (const [sectionCode, sectionOver] of Object.entries(overrides.sections)) {
    const section = (page.sections || []).find(s => s.code === sectionCode)
    if (!section || !isPlainObject(sectionOver)) continue
    if (typeof sectionOver.name === 'string' && sectionOver.name.trim()) {
      section.name = sectionOver.name.trim()
    }
    if (!Array.isArray(sectionOver.bindings) || !Array.isArray(section.bindings)) continue
    sectionOver.bindings.forEach((ov, index) => {
      if (!ov) return
      const binding = section.bindings[index]
      if (!binding) return
      if (typeof ov.label === 'string' && ov.label.trim()) {
        binding.label = ov.label.trim()
      }
      if (typeof ov.xid === 'string' && ov.xid.trim()) {
        binding.xid = ov.xid.trim()
      }
      if (isPlainObject(ov.config)) {
        if (!isPlainObject(binding.config)) binding.config = {}
        deepMergeInto(binding.config, ov.config)
      }
    })
  }
  return page
}

// ---------------- 字段遍历 ----------------

const FIELD_LABELS = {
  temp: '温度',
  humi: '湿度',
  humidity: '湿度',
  supplyTemp: '送风温度',
  returnTemp: '回风温度',
  fanFreq: '风机频率',
  valve: '水阀开度',
  filter: '滤网压差',
  alarm: '告警状态',
  switch: '开关控制',
  pressure: '蒸汽压力',
  waterLevel: '汽包水位',
  flueTemp: '排烟温度',
  condenserTemp: '冷凝器排烟温度',
  pumpFreq: '给水泵频率反馈',
  pumpSetFreq: '给水泵给定频率',
  burner: '燃烧器',
  gasFlow: '燃气流量',
  brightness: '亮度',
  power: '功率',
  energy: '能耗',
  fault: '故障',
  mode: '模式',
  status: '状态',
  metric: '主指标',
  metric2: '次指标',
  alarmCount: '告警数',
  onlineCount: '在线数量',
  offlineCount: '离线数量',
  alarmTotal: '报警数量',
  phases: '三相负载率',
  a: 'A相',
  b: 'B相',
  c: 'C相',
  online: '在线',
  offline: '离线',
  load: '负载率',
  battery: '电池剩余',
  outputPower: '输出功率',
  inputVoltage: '输入电压',
  voltage: '电压',
  current: '电流',
  frequency: '频率',
  run: '运行状态',
  set: '设定值',
  totalPower: '总功率',
  itPower: 'IT功率',
  acPower: '空调功率',
  upsLoad: 'UPS负载',
  totalEnergy: '总能耗',
  unitEnergy: '单位能耗',
  pue: 'PUE',
  temperature: '温度',
  avgTemp: '平均温度',
  avgHumi: '平均湿度',
  co2: 'CO₂浓度',
  ratio: '占比',
  start: '开启',
  stop: '关闭',
  count: '数量',
  // 网络机房 —— UPS 主机
  inputAbVoltage: '输入AB相电压',
  inputBcVoltage: '输入BC相电压',
  inputCaVoltage: '输入CA相电压',
  outputAbVoltage: '输出AB相电压',
  outputBcVoltage: '输出BC相电压',
  outputCaVoltage: '输出CA相电压',
  inputAVoltage: '输入A相电压',
  inputBVoltage: '输入B相电压',
  inputCVoltage: '输入C相电压',
  inputACurrent: '输入A相电流',
  inputBCurrent: '输入B相电流',
  inputCCurrent: '输入C相电流',
  inputFreq: '输入频率',
  inputAPf: '输入A相功率因数',
  inputBPf: '输入B相功率因数',
  inputCPf: '输入C相功率因数',
  outputAVoltage: '输出A相电压',
  outputBVoltage: '输出B相电压',
  outputCVoltage: '输出C相电压',
  outputACurrent: '输出A相电流',
  outputBCurrent: '输出B相电流',
  outputCCurrent: '输出C相电流',
  outputFreq: '输出频率',
  outputAApparent: '输出A相视在功率',
  outputBApparent: '输出B相视在功率',
  outputCApparent: '输出C相视在功率',
  outputAActive: '输出A相有功功率',
  outputBActive: '输出B相有功功率',
  outputCActive: '输出C相有功功率',
  outputALoad: '输出A相负载率',
  outputBLoad: '输出B相负载率',
  outputCLoad: '输出C相负载率',
  envTemp: '机内温度',
  batteryPosVoltage: '电池正组电压',
  batteryNegVoltage: '电池负组电压',
  batteryPosCurrent: '电池正组电流',
  batteryNegCurrent: '电池负组电流',
  batteryTemp: '电池温度',
  batteryBackup: '后备时间',
  batteryCapacity: '电池容量',
  bypassAVoltage: '旁路A相电压',
  bypassBVoltage: '旁路B相电压',
  bypassCVoltage: '旁路C相电压',
  bypassFreq: '旁路频率',
  sysStatus: '系统状态',
  bits: '状态位',
  // 网络机房 —— UPS 输出电量仪
  phaseAVoltage: 'A相电压',
  phaseBVoltage: 'B相电压',
  phaseCVoltage: 'C相电压',
  lineAbVoltage: 'AB线电压',
  lineBcVoltage: 'BC线电压',
  lineCaVoltage: 'CA线电压',
  currentA: 'A相电流',
  currentB: 'B相电流',
  currentC: 'C相电流',
  activeA: 'A相有功功率',
  activeB: 'B相有功功率',
  activeC: 'C相有功功率',
  totalActive: '总有功功率',
  reactiveA: 'A相无功功率',
  reactiveB: 'B相无功功率',
  reactiveC: 'C相无功功率',
  totalReactive: '总无功功率',
  pfA: 'A相功率因数',
  pfB: 'B相功率因数',
  pfC: 'C相功率因数',
  apparentA: 'A相视在功率',
  apparentB: 'B相视在功率',
  apparentC: 'C相视在功率',
  totalApparent: '总视在功率',
  freq: '频率',
  activeEnergyIn: '正向有功电能',
  activeEnergyOut: '反向有功电能',
  reactiveEnergyIn: '正向无功电能',
  reactiveEnergyOut: '反向无功电能',
  // 网络机房 —— 空调 / 温湿度 / 氢气传感器
  setTemp: '设定温度',
  h2: '氢气浓度',
  hydrogen: '氢气浓度',
  // 网络机房 —— 事件统计
  alarmPoints: '告警测点',
  offlineDevices: '离线设备',
  alarmRooms: '告警机房',
  generalAlarm: '一般告警',
  importantAlarm: '重要告警',
  seriousAlarm: '严重告警',
  urgentAlarm: '紧急告警',
  alarmDevices: '告警设备',
  totalDevices: '设备总数',
  // 网络机房 —— 系统时间 / 平台信息
  year: '年',
  month: '月',
  day: '日',
  hour: '时',
  minute: '分',
  second: '秒',
  weekday: '星期',
  smsSent: '成功短信',
  networkAlarmSent: '成功网络告警',
  smsGatewayCount: '短信网关数量',
  emailSent: '成功邮件',
  simBalance: 'SIM 卡余额',
  signalStrength: '信号强度'
}

function friendlyName(rawKey) {
  let key = String(rawKey || '')
  if (key.endsWith('Xid')) key = key.slice(0, -3)
  if (FIELD_LABELS[key]) return FIELD_LABELS[key]
  // camelCase -> 原样，避免丢失技术人员可识别的字段名
  return key
}

function labelForConfigPath(path) {
  const segs = path.map(friendlyName)
  return segs.join(' · ')
}

function makeField(path, kind, label, baseValue) {
  return {
    key: path.join('.'),
    path: [...path],
    kind,
    label,
    baseValue: baseValue == null ? '' : String(baseValue)
  }
}

/**
 * 固定绑定（非 deviceList）的显示名称字段。
 * 没有内置 label 的绑定（例如告警列表）不生成该字段。
 */
export function makeBindingLabelField(binding) {
  if (!binding || typeof binding !== 'object') return null
  const raw = binding.label != null ? binding.label : (binding.title != null ? binding.title : binding.name)
  if (raw == null || String(raw).trim() === '') return null
  return makeField(['label'], 'label', '显示名称', String(raw))
}

function collectConfigFields(obj, basePath, depth, fields) {
  if (!isPlainObject(obj)) return
  for (const [key, val] of Object.entries(obj)) {
    if (key === 'refXid' || key === 'refXids') continue
    const path = [...basePath, key]
    if (key.endsWith('Xid') && typeof val === 'string') {
      if (val.startsWith('_')) continue
      fields.push(makeField(['config', ...path], 'xid', labelForConfigPath(path), val))
      continue
    }
    if (isPlainObject(val)) {
      collectConfigFields(val, path, depth + 1, fields)
      continue
    }
    if (depth > 0 && typeof val === 'string' && /^\d{4,}$/.test(val)) {
      fields.push(makeField(['config', ...path], 'xid', labelForConfigPath(path), val))
    }
  }
}

/**
 * 返回一个绑定上所有可编辑字段
 * @param {object} binding 合并后的内置绑定（含默认 config）
 */
export function collectFields(binding) {
  const fields = []
  if (!binding || typeof binding !== 'object') return fields

  if (typeof binding.xid === 'string' && binding.xid && !binding.xid.startsWith('_')) {
    fields.push(makeField(['xid'], 'xid', '主 xid', binding.xid))
  }

  const cfg = binding.config
  if (isPlainObject(cfg)) {
    collectConfigFields(cfg, [], 0, fields)
  }

  if (binding.widget === 'alarm-list' || binding.xid === '_active_alarms_') {
    if (isPlainObject(cfg) && Array.isArray(cfg.refXids)) {
      fields.push(
        makeField(['config', 'refXids'], 'refXids', '告警过滤（多个用逗号/空格分隔）', cfg.refXids.join(', '))
      )
    } else if (isPlainObject(cfg) && cfg.refXid != null) {
      fields.push(makeField(['config', 'refXid'], 'refXid', '告警过滤 refXid', String(cfg.refXid)))
    }
  }

  return fields
}

/** 读取绑定对象上某字段的当前展示值 */
export function readFieldValue(binding, field) {
  const raw = getByPath(binding, field.path)
  if (raw == null) return ''
  if (field.kind === 'refXids') {
    return Array.isArray(raw) ? raw.join(', ') : String(raw)
  }
  return String(raw)
}

export function parseRefXids(raw) {
  return String(raw == null ? '' : raw)
    .split(/[,，\s]+/)
    .map(s => s.trim())
    .filter(Boolean)
}

export function isFieldEmpty(field, raw) {
  if (field.kind === 'refXids') return parseRefXids(raw).length === 0
  return !String(raw == null ? '' : raw).trim()
}

function normalized(field, raw) {
  if (field.kind === 'refXids') return JSON.stringify(parseRefXids(raw))
  return String(raw == null ? '' : raw).trim()
}

export function isSameValue(field, a, b) {
  return normalized(field, a) === normalized(field, b)
}

export function isSameAsBase(field, raw) {
  return isSameValue(field, raw, field.baseValue)
}

/**
 * 在给定绑定对象上应用一个字段编辑值（用于修改配置草稿）
 */
export function setFieldOnBinding(binding, field, raw) {
  const trimmed = String(raw == null ? '' : raw).trim()
  if (field.kind === 'label') {
    binding.label = trimmed
    return
  }
  if (field.path[0] === 'xid') {
    binding.xid = trimmed
    return
  }
  if (!isPlainObject(binding.config)) binding.config = {}
  if (field.kind === 'refXid') {
    binding.config.refXid = trimmed
    return
  }
  if (field.kind === 'refXids') {
    binding.config.refXids = parseRefXids(raw)
    return
  }
  // config 下的字段：field.path = ['config', ...configPath]
  setByPath(binding.config, field.path.slice(1), trimmed)
}

/**
 * 生成只含差异字段的 bindings 覆盖。
 *
 * @param {Array} pageModels 页面模型 [{code, name, sections:[{code,name,bindings:[{index,binding,fields}]}]}]
 * @param {object} draft { [pageCode]: { [sectionCode]: { [bindingIndex]: { [fieldKey]: string } } } }
 * @returns {object} { [pageCode]: { sections: { [sectionCode]: { bindings: [...] } } } }
 */
export function buildBindingOverrides(pageModels, draft) {
  const out = {}
  for (const page of pageModels || []) {
    const pageDraft = draft && draft[page.code]
    if (!pageDraft) continue
    const pageOut = {}
    for (const section of page.sections || []) {
      const sectionDraft = pageDraft[section.code]
      if (!sectionDraft) continue
      const outSection = {}
      if (typeof sectionDraft.__name === 'string') {
        const nextName = sectionDraft.__name.trim()
        if (!nextName) {
          throw new Error(`「${page.name} / ${section.name || section.code}」的「区块名称」不能为空`)
        }
        if (nextName !== String(section.name || '').trim()) {
          outSection.name = nextName
        }
      }
      const stateOut = []
      for (const bm of section.bindings || []) {
        const bindingDraft = sectionDraft[bm.index]
        if (!bindingDraft) continue
        const ov = {}
        for (const field of bm.fields || []) {
          const raw = bindingDraft[field.key]
          if (isSameAsBase(field, raw)) continue
          if (isFieldEmpty(field, raw)) {
            const where = `${page.name} / ${section.name} / ${bm.binding.label || ('绑定 ' + (bm.index + 1))}`
            throw new Error(`「${where}」的「${field.label}」不能为空`)
          }
          if (field.kind === 'label') {
            ov.label = String(raw).trim()
          } else if (field.path[0] === 'xid') {
            ov.xid = String(raw).trim()
          } else if (field.kind === 'refXid') {
            if (!isPlainObject(ov.config)) ov.config = {}
            ov.config.refXid = String(raw).trim()
          } else if (field.kind === 'refXids') {
            if (!isPlainObject(ov.config)) ov.config = {}
            ov.config.refXids = parseRefXids(raw)
          } else {
            if (!isPlainObject(ov.config)) ov.config = {}
            setByPath(ov.config, field.path.slice(1), String(raw).trim())
          }
        }
        if (Object.keys(ov).length > 0) stateOut[bm.index] = ov
      }
      if (Object.keys(stateOut).length > 0) {
        outSection.bindings = stateOut
      }
      if (Object.keys(outSection).length > 0) {
        pageOut[section.code] = outSection
      }
    }
    if (Object.keys(pageOut).length > 0) out[page.code] = { sections: pageOut }
  }
  return out
}
