/**
 * 设备列表（动态设备）配置工具
 *
 * 区块可在配置中声明 deviceList 元数据，说明该区块是一组可增删的设备：
 *   - widget / group：生成设备卡片的固定渲染类型
 *   - makeXids(seq)：按设备序号生成默认绑点结构（主 xid + config 子 xid；用于模板字段与非 xid 默认值）
 *   - extractSeq(device)：从已有绑点反推设备序号，用于新增设备时避免重号
 *   - textFields：除 xid 之外的可编辑文本配置（例如照明的控制模式）
 *
 * 设备覆盖保存在 config.json 的 devices 字段：
 *   devices[pageCode][sectionCode] = [{ id, label, xid, config }, ...]
 * 只要设备列表与内置默认完全一致，就不写入覆盖，保持配置文件干净。
 *
 * 运行顺序：先应用设备列表覆盖（整段替换该区块 bindings），再应用普通的
 * bindings 绑点覆盖（xid / 告警过滤的细粒度修改），最后刷新依赖设备数量的配置
 * （例如机组开机率 gauge 的 max）。
 */
import {
  deepClone,
  isPlainObject,
  collectFields,
  readFieldValue,
  isFieldEmpty,
  getByPath,
  setByPath,
} from './bindingConfig.js'

/** 内置默认设备的稳定 id（用户未改动设备列表时使用） */
export function defaultDeviceId(sectionCode, index) {
  return `${sectionCode}-${index + 1}`
}

/** 把运行时的绑定配置转成配置页可编辑的设备草稿（不含 widget/group 等运行字段） */
export function deviceDraftFromBinding(binding, id) {
  return {
    id,
    label: binding?.label || '',
    xid: binding?.xid || '',
    config: deepClone(binding?.config || {}),
  }
}

/** 把设备草稿还原成运行时 binding（补回 widget/group，并带上稳定 deviceId） */
export function deviceBindingFromDraft(device, schema) {
  return {
    deviceId: device?.id || '',
    xid: device?.xid || '',
    widget: schema?.widget || '',
    label: device?.label || '',
    group: schema?.group || '',
    config: deepClone(device?.config || {}),
  }
}

/** 设备字段列表：从内置绑定模板收集 xid 字段，保证新增设备也拥有完整字段 */
export function makeDeviceFields(schema, baseBindings) {
  let templateBinding
  if (Array.isArray(baseBindings) && baseBindings.length > 0) {
    const first = deviceDraftFromBinding(baseBindings[0], defaultDeviceId('tpl', 0))
    templateBinding = deviceBindingFromDraft(first, schema)
  } else {
    const made = schema?.makeXids ? schema.makeXids(1) : {}
    templateBinding = deviceBindingFromDraft(
      { id: 'tpl', label: '', xid: made.xid || '', config: made.config || {} },
      schema
    )
  }
  return collectFields(templateBinding)
}

/** 将配置中的 xid 字段全部置空（保留 mode 等非 xid 默认值） */
function blankXidFields(value) {
  if (Array.isArray(value)) return value.map(blankXidFields)
  if (!isPlainObject(value)) return value
  const out = {}
  for (const [key, val] of Object.entries(value)) {
    out[key] = /Xid$|^refXids$/.test(key) ? '' : blankXidFields(val)
  }
  return out
}

/**
 * 新增一台设备：自动分配不冲突的标签序号、稳定 id 和绑点字段结构。
 * 新增设备的 xid 全部留空，由用户填写真实数据点后再保存，避免占位 xid 被误当真实绑点。
 */
export function createDeviceDraft(schema, devices, sectionCode) {
  const list = Array.isArray(devices) ? devices : []
  const maxSeq = list.reduce((max, d) => {
    const seq = schema?.extractSeq ? Number(schema.extractSeq(d)) || 0 : 0
    return Math.max(max, seq)
  }, 0)
  let seq = Math.max(maxSeq, list.length) + 1

  let made
  for (let guard = 0; guard < 1000; guard++) {
    made = schema.makeXids(seq)
    if (!list.some(d => String(d.xid || '').trim() === String(made.xid || '').trim())) break
    seq += 1
  }

  return {
    id: `${sectionCode}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    label: `${schema.labelPrefix || ''}${seq}${schema.labelSuffix || ''}`,
    xid: '',
    config: blankXidFields(deepClone(made.config || {})),
  }
}

/** 将 config.json 中的设备列表覆盖应用到页面配置（原地修改） */
export function applyDeviceOverridesToPage(page, pageDevices) {
  if (!page || !isPlainObject(pageDevices)) return page
  for (const section of page.sections || []) {
    const schema = section.deviceList
    if (!schema) continue
    const list = pageDevices[section.code]
    if (!Array.isArray(list)) continue
    section.bindings = list.map(device => deviceBindingFromDraft(device, schema))
  }
  return page
}

/** 依赖设备数量的配置：如 gauge.max 跟随对应设备区块的数量 */
export function applyDerivedDeviceConfig(page) {
  if (!page) return page
  const counts = new Map()
  for (const section of page.sections || []) {
    if (section.deviceList) {
      counts.set(section.code, Array.isArray(section.bindings) ? section.bindings.length : 0)
    }
  }
  for (const section of page.sections || []) {
    for (const binding of section.bindings || []) {
      const cfg = binding?.config
      if (!isPlainObject(cfg) || !cfg.maxFromSection) continue
      const count = counts.get(cfg.maxFromSection)
      if (count == null) continue
      cfg.max = Math.max(1, count)
    }
  }
  return page
}

// ---------------- 配置页草稿 → 设备覆盖 ----------------

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical)
  if (isPlainObject(value)) {
    const out = {}
    for (const key of Object.keys(value).sort()) out[key] = canonical(value[key])
    return out
  }
  return value
}

function normalizeDeviceDraft(device, fields, textFields, pageName, sectionName, position) {
  const label = String(device?.label == null ? '' : device.label).trim()
  const where = `${pageName} / ${sectionName} / ${label || ('第 ' + (position + 1) + ' 台设备')}`
  if (!label) {
    throw new Error(`「${where}」的「设备名称」不能为空`)
  }

  const config = deepClone(device?.config || {})
  for (const field of fields || []) {
    if (field.path[0] === 'xid') continue
    const raw = readFieldValue(device, field)
    if (isFieldEmpty(field, raw)) {
      throw new Error(`「${where}」的「${field.label}」不能为空`)
    }
    setByPath(config, field.path.slice(1), String(raw == null ? '' : raw).trim())
  }

  const xid = String(device?.xid == null ? '' : device.xid).trim()
  const xidField = (fields || []).find(f => f.path[0] === 'xid')
  if (!xid || (xidField && isFieldEmpty(xidField, xid))) {
    throw new Error(`「${where}」的「主 xid」不能为空`)
  }

  const normalized = { id: device?.id || '', label, xid, config }
  for (const tf of textFields || []) {
    const raw = getByPath(device, tf.path)
    if (raw != null) setByPath(normalized, tf.path, String(raw).trim())
  }
  return normalized
}

/**
 * 生成 config.json 的 devices 覆盖。
 *
 * @param {Array} pageModels 配置页模型：[{code,name,sections:[{code,name,kind,fields,textFields,deviceList,defaultDevices}]}]
 * @param {object} draft { [pageCode]: { [sectionCode]: { devices: [...] } } }
 * @returns {object} { [pageCode]: { [sectionCode]: [{id,label,xid,config}] } }
 */
export function buildDeviceOverrides(pageModels, draft) {
  const out = {}
  for (const page of pageModels || []) {
    const pageDraft = draft && draft[page.code]
    if (!pageDraft) continue
    const pageOut = {}
    for (const section of page.sections || []) {
      if (section.kind !== 'devices' || !section.deviceList) continue
      const sectionDraft = pageDraft[section.code]
      const list = Array.isArray(sectionDraft?.devices) ? sectionDraft.devices : null
      if (!list) continue

      const normalizedList = list.map((device, index) =>
        normalizeDeviceDraft(device, section.fields, section.textFields, page.name, section.name, index)
      )

      // 与内置默认设备一致则不写入覆盖，避免 config.json 膨胀
      const defaults = (section.defaultDevices || []).map((device, index) =>
        normalizeDeviceDraft(device, section.fields, section.textFields, page.name, section.name, index)
      )
      if (JSON.stringify(canonical(normalizedList)) === JSON.stringify(canonical(defaults))) continue
      pageOut[section.code] = normalizedList
    }
    if (Object.keys(pageOut).length > 0) out[page.code] = pageOut
  }
  return out
}
