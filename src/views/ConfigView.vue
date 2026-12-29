<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRouter, onBeforeRouteLeave } from 'vue-router'
import {
  pageBindings,
  subsystems,
  plannedSubsystems,
  getBasePageConfig,
  getPageConfig,
} from '../config/registry'
import { getAppConfig } from '../config/appConfig'
import { loadConfig, saveConfig, applyRuntimeConfig, getConfigLoaded } from '../api'
import {
  collectFields,
  makeBindingLabelField,
  readFieldValue,
  isSameAsBase,
  isSameValue,
  isFieldEmpty,
  buildBindingOverrides,
  setFieldOnBinding,
  getByPath,
  setByPath,
  deepClone,
} from '../utils/bindingConfig'
import {
  deviceDraftFromBinding,
  createDeviceDraft,
  buildDeviceOverrides as buildDeviceOverridePayload,
  defaultDeviceId,
  makeDeviceFields,
} from '../utils/deviceConfig'
import { clearSession } from '../store/auth'

const router = useRouter()

// 页面顺序：楼宇总览 → 子系统页面
const PAGE_ORDER = (() => {
  const codes = []
  const add = code => {
    if (pageBindings[code] && !codes.includes(code)) codes.push(code)
  }
  add('building-overview')
  for (const s of subsystems) {
    for (const p of s.pages || []) add(p.code)
  }
  for (const code of Object.keys(pageBindings)) add(code)
  return codes
})()

const pageModels = ref([])
const draft = ref({})
const baseline = ref({})
const activePageCode = ref(PAGE_ORDER[0] || '')
const search = ref('')
const saving = ref(false)
const loadingConfig = ref(false)
const notice = ref({ type: '', text: '' })
let noticeTimer = null

// 接口配置（apiBase / apiKey / mock）
const apiDraft = ref({ apiBase: '', apiKey: '', mock: true })
const apiBaseline = ref({ apiBase: '', apiKey: '', mock: true })

function apiConfigFromApp() {
  const cfg = getAppConfig() || {}
  return {
    apiBase: cfg.apiBase || '',
    apiKey: cfg.apiKey || '',
    mock: cfg.mock !== false,
  }
}

function resetApiDraft() {
  apiDraft.value = apiConfigFromApp()
  apiBaseline.value = deepClone(apiDraft.value)
}

function setNotice(type, text, autoClear = false) {
  notice.value = { type, text }
  if (noticeTimer) {
    clearTimeout(noticeTimer)
    noticeTimer = null
  }
  if (autoClear) {
    noticeTimer = setTimeout(() => {
      notice.value = { type: '', text: '' }
      noticeTimer = null
    }, 5000)
  }
}

/**
 * 用内置默认配置构建「页面 → 区块 → 绑定 → 字段」模型；
 * 草稿初始值来自当前生效配置（内置默认 + 已保存的 bindings 覆盖）。
 */
function buildAll() {
  resetApiDraft()
  const pages = []
  const draftObj = {}

  for (const code of PAGE_ORDER) {
    const basePage = getBasePageConfig(code)
    if (!basePage) continue
    const effectivePage = getPageConfig(code) || deepClone(basePage)
    const pageModel = {
      code,
      name: basePage.name || code,
      description: basePage.description || '',
      sections: [],
    }
    draftObj[code] = {}

    for (const sec of basePage.sections || []) {
      const effSec = (effectivePage.sections || []).find(s => s.code === sec.code)
      const effSectionName = effSec && typeof effSec.name === 'string' ? effSec.name : sec.name

      // 设备列表区块：按设备数组维护，可增删设备及每台设备的绑点
      if (sec.deviceList) {
        const schema = sec.deviceList
        const baseBindings = sec.bindings || []
        const effBindings = effSec && Array.isArray(effSec.bindings) ? effSec.bindings : baseBindings
        const defaultDevices = baseBindings.map((b, i) =>
          deviceDraftFromBinding(b, defaultDeviceId(sec.code, i))
        )
        const devices = effBindings.map((b, i) =>
          deviceDraftFromBinding(b, b.deviceId || defaultDeviceId(sec.code, i))
        )
        draftObj[code][sec.code] = { __name: effSectionName, devices }
        pageModel.sections.push({
          code: sec.code,
          name: sec.name || sec.code,
          kind: 'devices',
          deviceList: schema,
          fields: makeDeviceFields(schema, baseBindings),
          textFields: schema.textFields || [],
          defaultDevices,
        })
        continue
      }

      const secModel = {
        code: sec.code,
        name: sec.name || sec.code,
        kind: 'bindings',
        bindings: [],
      }
      draftObj[code][sec.code] = { __name: effSectionName }

      ;(sec.bindings || []).forEach((baseBinding, index) => {
        const effBinding = effSec && effSec.bindings
          ? (effSec.bindings[index] || baseBinding)
          : baseBinding
        if (effBinding && effBinding._hidden) return
        const labelField = makeBindingLabelField(baseBinding)
        const fields = labelField
          ? [labelField, ...collectFields(baseBinding)]
          : collectFields(baseBinding)
        if (!fields.length) return
        const values = {}
        for (const f of fields) {
          values[f.key] = readFieldValue(effBinding, f)
        }
        draftObj[code][sec.code][index] = values
        secModel.bindings.push({
          index,
          binding: baseBinding,
          fields,
          displayName: baseBinding.label || baseBinding.title || baseBinding.name || ('绑定 ' + (index + 1)),
          widget: baseBinding.widget || '',
        })
      })

      if (secModel.bindings.length > 0) pageModel.sections.push(secModel)
    }

    if (pageModel.sections.length > 0) pages.push(pageModel)
  }

  pageModels.value = pages
  draft.value = draftObj
  baseline.value = deepClone(draftObj)

  if (!pages.some(p => p.code === activePageCode.value)) {
    activePageCode.value = pages[0]?.code || ''
  }
}

const activePage = computed(() => pageModels.value.find(p => p.code === activePageCode.value) || null)

const pageGroups = computed(() => {
  const subsystemPageCodes = new Set(
    subsystems.flatMap(s => (s.pages || []).map(p => p.code))
  )
  const groups = []
  const buildingPage = pageModels.value.find(p => p.code === 'building-overview')
  if (buildingPage) groups.push({ key: 'building', name: '楼宇总览', pages: [buildingPage] })
  const subsystemPages = pageModels.value.filter(p => subsystemPageCodes.has(p.code))
  if (subsystemPages.length) groups.push({ key: 'subsystems', name: '子系统', pages: subsystemPages })
  return groups
})

const plannedNames = computed(() => plannedSubsystems.map(s => s.name).join('、'))

// ---------------- 草稿读取与校验 ----------------

function sectionNameValue(pageCode, sectionCode) {
  const v = draft.value?.[pageCode]?.[sectionCode]?.__name
  return v == null ? '' : String(v)
}

function sectionNameBaseline(pageCode, sectionCode) {
  const v = baseline.value?.[pageCode]?.[sectionCode]?.__name
  return v == null ? '' : String(v)
}

function sectionNameChanged(pageCode, sectionCode) {
  return sectionNameValue(pageCode, sectionCode).trim() !== sectionNameBaseline(pageCode, sectionCode).trim()
}

function sectionNameInvalid(pageCode, sectionCode) {
  return !sectionNameValue(pageCode, sectionCode).trim()
}

function sectionNameIsDefault(pageCode, sec) {
  return sectionNameValue(pageCode, sec.code).trim() === String(sec.name || '').trim()
}

function resetSectionName(pageCode, sec) {
  draft.value[pageCode][sec.code].__name = sec.name || ''
}

function bindingDisplayName(pageCode, sectionCode, bm) {
  const labelField = (bm.fields || []).find(f => f.kind === 'label')
  if (labelField) {
    const v = fieldValue(pageCode, sectionCode, bm.index, labelField)
    if (String(v || '').trim()) return String(v)
  }
  return bm.displayName
}

function fieldValue(pageCode, sectionCode, index, field) {
  const v = draft.value?.[pageCode]?.[sectionCode]?.[index]?.[field.key]
  return v == null ? '' : v
}

function baselineValue(pageCode, sectionCode, index, field) {
  const v = baseline.value?.[pageCode]?.[sectionCode]?.[index]?.[field.key]
  return v == null ? '' : v
}

function fieldChanged(pageCode, sectionCode, index, field) {
  return !isSameValue(field, fieldValue(pageCode, sectionCode, index, field), baselineValue(pageCode, sectionCode, index, field))
}

function fieldIsDefault(pageCode, sectionCode, index, field) {
  return isSameAsBase(field, fieldValue(pageCode, sectionCode, index, field))
}

function fieldInvalid(pageCode, sectionCode, index, field) {
  return isFieldEmpty(field, fieldValue(pageCode, sectionCode, index, field))
}

function bindingDirty(pageCode, sectionCode, bm) {
  return bm.fields.some(f => fieldChanged(pageCode, sectionCode, bm.index, f))
}

function bindingAllDefault(pageCode, sectionCode, bm) {
  return bm.fields.every(f => fieldIsDefault(pageCode, sectionCode, bm.index, f))
}

function resetField(pageCode, sectionCode, index, field) {
  draft.value[pageCode][sectionCode][index][field.key] = field.baseValue
}

// ---------------- 设备列表编辑 ----------------

function deviceList(pageCode, sectionCode) {
  return draft.value?.[pageCode]?.[sectionCode]?.devices || []
}

function baselineDeviceList(pageCode, sectionCode) {
  return baseline.value?.[pageCode]?.[sectionCode]?.devices || []
}

function deviceCount(pageCode, sectionCode) {
  return deviceList(pageCode, sectionCode).length
}

function deviceBaselineById(pageCode, sectionCode, id) {
  return baselineDeviceList(pageCode, sectionCode).find(d => d.id === id) || null
}

function deviceFieldValue(device, field) {
  return readFieldValue(device, field)
}

function deviceFieldInvalid(device, field) {
  return isFieldEmpty(field, readFieldValue(device, field))
}

function deviceFieldChanged(pageCode, sectionCode, device, field) {
  const base = deviceBaselineById(pageCode, sectionCode, device.id)
  if (!base) return false
  return !isSameValue(field, readFieldValue(device, field), readFieldValue(base, field))
}

function deviceLabelInvalid(device) {
  return !String(device.label == null ? '' : device.label).trim()
}

function deviceLabelChanged(pageCode, sectionCode, device) {
  const base = deviceBaselineById(pageCode, sectionCode, device.id)
  if (!base) return false
  return String(device.label == null ? '' : device.label).trim() !== String(base.label == null ? '' : base.label).trim()
}

function deviceTextValue(device, tf) {
  const v = getByPath(device, tf.path)
  return v == null ? '' : String(v)
}

function deviceTextChanged(pageCode, sectionCode, device, tf) {
  const base = deviceBaselineById(pageCode, sectionCode, device.id)
  if (!base) return false
  return deviceTextValue(device, tf).trim() !== deviceTextValue(base, tf).trim()
}

function isNewDevice(pageCode, sectionCode, device) {
  return !deviceBaselineById(pageCode, sectionCode, device.id)
}

function deviceDirty(pageCode, sectionCode, device) {
  if (isNewDevice(pageCode, sectionCode, device)) return true
  if (deviceLabelChanged(pageCode, sectionCode, device)) return true
  const sec = pageModels.value
    .find(p => p.code === pageCode)
    ?.sections.find(s => s.code === sectionCode)
  if (!sec) return false
  return (sec.textFields || []).some(tf => deviceTextChanged(pageCode, sectionCode, device, tf)) ||
    (sec.fields || []).some(f => deviceFieldChanged(pageCode, sectionCode, device, f))
}

function deviceSectionDirtyCount(pageCode, sec) {
  const draftList = deviceList(pageCode, sec.code)
  const baseList = baselineDeviceList(pageCode, sec.code)
  const baseById = new Map(baseList.map(d => [d.id, d]))
  const draftIds = new Set(draftList.map(d => d.id))
  let n = 0
  for (const dev of draftList) {
    const base = baseById.get(dev.id)
    if (!base) {
      n += 1
      continue
    }
    if (deviceLabelChanged(pageCode, sec.code, dev)) n += 1
    for (const tf of sec.textFields || []) {
      if (deviceTextChanged(pageCode, sec.code, dev, tf)) n += 1
    }
    for (const f of sec.fields || []) {
      if (deviceFieldChanged(pageCode, sec.code, dev, f)) n += 1
    }
  }
  for (const base of baseList) {
    if (!draftIds.has(base.id)) n += 1
  }
  return n
}

function visibleDevices(page, sec) {
  const list = deviceList(page.code, sec.code)
  const q = search.value.trim().toLowerCase()
  if (!q) return list
  const match = text => String(text == null ? '' : text).toLowerCase().includes(q)
  if (match(page.name) || match(page.code) || match(sec.name) || match(sectionNameValue(page.code, sec.code))) return list
  return list.filter(dev => {
    if (match(dev.label) || match(sec.deviceList?.widget) || match(sec.deviceList?.addLabel)) return true
    if ((sec.fields || []).some(f => match(f.label) || match(f.key) || match(readFieldValue(dev, f)))) return true
    if ((sec.textFields || []).some(tf => match(tf.label) || match(tf.key) || match(deviceTextValue(dev, tf)))) return true
    return false
  })
}

function addDevice(page, sec) {
  const list = draft.value?.[page.code]?.[sec.code]?.devices
  if (!Array.isArray(list)) return
  try {
    list.push(createDeviceDraft(sec.deviceList, list, sec.code))
  } catch (e) {
    setNotice('error', e.message || '添加设备失败')
  }
}

function removeDevice(page, sec, device) {
  const list = draft.value?.[page.code]?.[sec.code]?.devices
  if (!Array.isArray(list)) return
  const index = list.findIndex(d => d.id === device.id)
  if (index < 0) return
  if (!window.confirm(`确定删除设备「${device.label || '未命名设备'}」吗？保存前可用撤销恢复。`)) return
  list.splice(index, 1)
}

function resetDeviceSection(page, sec) {
  draft.value[page.code][sec.code].devices = deepClone(sec.defaultDevices || [])
  setNotice('info', '已恢复为内置默认设备列表，保存后生效', true)
}

function onDeviceLabelInput(device, event) {
  device.label = event.target.value
}

function onDeviceTextInput(device, tf, event) {
  setByPath(device, tf.path, event.target.value)
}

function onDeviceFieldInput(device, field, event) {
  setFieldOnBinding(device, field, event.target.value)
}

const dirtyByPage = computed(() => {
  const out = {}
  for (const page of pageModels.value) {
    let n = 0
    for (const sec of page.sections) {
      if (sectionNameChanged(page.code, sec.code)) n++
      if (sec.kind === 'devices') {
        n += deviceSectionDirtyCount(page.code, sec)
        continue
      }
      for (const bm of sec.bindings) {
        for (const f of bm.fields) {
          if (fieldChanged(page.code, sec.code, bm.index, f)) n++
        }
      }
    }
    if (n > 0) out[page.code] = n
  }
  return out
})

const apiDirtyCount = computed(() => {
  const base = apiBaseline.value
  const cur = apiDraft.value
  let n = 0
  if (String(cur.apiBase || '') !== String(base.apiBase || '')) n++
  if (String(cur.apiKey || '') !== String(base.apiKey || '')) n++
  if (Boolean(cur.mock) !== Boolean(base.mock)) n++
  return n
})
const dirtyCount = computed(() => Object.values(dirtyByPage.value).reduce((sum, n) => sum + n, 0) + apiDirtyCount.value)
const hasDirty = computed(() => dirtyCount.value > 0)

// ---------------- 搜索过滤 ----------------
const filteredPage = computed(() => {
  const page = activePage.value
  if (!page) return null
  const q = search.value.trim().toLowerCase()
  const match = text => !q || String(text == null ? '' : text).toLowerCase().includes(q)
  if (q && (match(page.name) || match(page.code))) return page

  const sections = []
  for (const sec of page.sections) {
    const secName = sectionNameValue(page.code, sec.code)
    if (sec.kind === 'devices') {
      if (match(sec.name) || match(secName) || visibleDevices(page, sec).length > 0) sections.push(sec)
      continue
    }
    const bindings = []
    for (const bm of sec.bindings) {
      if (match(bm.displayName) || match(bm.widget) || match(sec.name) || match(secName)) {
        bindings.push(bm)
        continue
      }
      const fields = bm.fields.filter(f =>
        match(f.label) ||
        match(f.key) ||
        match(fieldValue(page.code, sec.code, bm.index, f))
      )
      if (fields.length > 0) bindings.push({ ...bm, fields })
    }
    if (bindings.length > 0) sections.push({ ...sec, bindings })
  }
  return { ...page, sections }
})

// ---------------- 操作 ----------------

function onUndo() {
  if (!hasDirty.value) return
  draft.value = deepClone(baseline.value)
  apiDraft.value = deepClone(apiBaseline.value)
  setNotice('info', '已撤销未保存的修改', true)
}

async function onReload() {
  if (loadingConfig.value || saving.value) return
  if (hasDirty.value && !window.confirm('有未保存的修改，确定重新加载服务端配置吗？')) return
  loadingConfig.value = true
  setNotice('', '')
  try {
    await loadConfig(true)
    buildAll()
    setNotice('success', '已重新加载服务端配置', true)
  } catch (e) {
    if (e.status === 401) {
      clearSession()
      setNotice('error', '登录已失效，请重新登录')
      router.replace({ path: '/login', query: { redirect: '/config' } })
    } else {
      setNotice('error', e.message || '重新加载失败')
    }
  } finally {
    loadingConfig.value = false
  }
}

async function onSave() {
  if (saving.value || loadingConfig.value) return
  setNotice('', '')
  let overrides
  let deviceOverrides
  try {
    overrides = buildBindingOverrides(pageModels.value, draft.value)
    deviceOverrides = buildDeviceOverridePayload(pageModels.value, draft.value)
  } catch (e) {
    setNotice('error', e.message || '配置校验失败')
    return
  }

  const nextApiBase = String(apiDraft.value.apiBase || '').trim()
  if (!nextApiBase) {
    setNotice('error', 'apiBase 接口地址不能为空')
    return
  }
  const nextConfig = deepClone(getAppConfig())
  nextConfig.apiBase = nextApiBase
  nextConfig.apiKey = String(apiDraft.value.apiKey || '').trim()
  nextConfig.mock = !!apiDraft.value.mock
  nextConfig.bindings = overrides
  if (Object.keys(deviceOverrides).length > 0) nextConfig.devices = deviceOverrides
  else delete nextConfig.devices

  saving.value = true
  try {
    await saveConfig(nextConfig)
    // 重新拉取服务端配置，确保前端状态与服务端文件一致
    try {
      await loadConfig(true)
    } catch (e) {
      if (e.status === 401) {
        clearSession()
        setNotice('error', '登录已失效，请重新登录')
        router.replace({ path: '/login', query: { redirect: '/config' } })
        return
      }
      applyRuntimeConfig(nextConfig)
    }
    buildAll()
    setNotice('success', `配置已保存，共更新 ${dirtyCountBefore.value} 处配置（含接口、绑点/设备），展示页将按新配置生效`, true)
  } catch (e) {
    if (e.status === 401) {
      clearSession()
      setNotice('error', '登录已失效，请重新登录')
      router.replace({ path: '/login', query: { redirect: '/config' } })
    } else {
      setNotice('error', e.message || '保存失败')
    }
  } finally {
    saving.value = false
  }
}

const dirtyCountBefore = ref(0)

// 保存前记录本次改动数，供保存成功提示使用
function snapshotDirtyBeforeSave() {
  dirtyCountBefore.value = dirtyCount.value
}

function onBeforeUnload(e) {
  if (!hasDirty.value) return
  e.preventDefault()
  e.returnValue = ''
}

onMounted(async () => {
  if (!getConfigLoaded()) {
    try {
      await loadConfig()
    } catch (e) {
      // 路由守卫已处理 401；其他错误允许使用内置默认配置继续编辑
      if (e.status === 401) {
        clearSession()
        router.replace({ path: '/login', query: { redirect: '/config' } })
        return
      }
    }
  }
  buildAll()
  window.addEventListener('beforeunload', onBeforeUnload)
})

onUnmounted(() => {
  window.removeEventListener('beforeunload', onBeforeUnload)
  if (noticeTimer) clearTimeout(noticeTimer)
})

onBeforeRouteLeave((to) => {
  if (to.meta.public) return true
  if (hasDirty.value) {
    return window.confirm('当前页面有未保存的配置修改，确定要离开吗？')
  }
  return true
})

// 在保存动作开始前记录 dirty 数量
function onSaveClick() {
  snapshotDirtyBeforeSave()
  onSave()
}
</script>

<template>
  <div class="config-page">
    <div class="config-top">
      <div class="config-heading">
        <h2>系统配置 · 绑点与设备管理</h2>
        <p>各页面的 xid 绑点和设备列表均在此维护；可新增/删除设备，保存后写回服务端 config.json。</p>
      </div>
      <div class="config-actions">
        <span v-if="hasDirty" class="dirty-badge">{{ dirtyCount }} 处未保存</span>
        <button class="cfg-btn ghost" type="button" :disabled="loadingConfig || saving" @click="onReload">
          {{ loadingConfig ? '加载中...' : '重新加载' }}
        </button>
        <button class="cfg-btn ghost" type="button" :disabled="!hasDirty || saving" @click="onUndo">撤销修改</button>
        <button class="cfg-btn primary" type="button" :disabled="saving || loadingConfig" @click="onSaveClick">
          {{ saving ? '保存中...' : '保存配置' }}
        </button>
      </div>
    </div>

    <div v-if="notice.text" :class="['cfg-notice', notice.type]">{{ notice.text }}</div>

    <div class="api-config">
      <div class="api-config-head">
        <span>接口配置</span>
        <span class="api-config-tip">保存后立即生效；真实数据对接时关闭模拟数据并填写 API 密钥</span>
      </div>
      <div class="api-config-grid">
        <label class="api-field">
          <span class="api-label">apiBase 接口地址</span>
          <input v-model="apiDraft.apiBase" class="field-input" placeholder="http://host:port/public" />
        </label>
        <label class="api-field">
          <span class="api-label">API 密钥（X-Api-Key 请求头）</span>
          <input v-model="apiDraft.apiKey" class="field-input" type="text" autocomplete="off" placeholder="填写服务端要求的 API Key" />
        </label>
        <label class="api-check">
          <input v-model="apiDraft.mock" type="checkbox" />
          <span>使用模拟数据（mock）</span>
        </label>
      </div>
    </div>

    <div class="config-body">
      <aside class="config-side">
        <input
          v-model="search"
          class="config-search"
          type="search"
          placeholder="搜索当前页面绑点/设备..."
        />
        <div class="side-groups">
          <div v-for="group in pageGroups" :key="group.key" class="side-group">
            <div class="side-group-title">{{ group.name }}</div>
            <button
              v-for="p in group.pages"
              :key="p.code"
              type="button"
              :class="['side-page', { active: p.code === activePageCode }]"
              @click="activePageCode = p.code"
            >
              <span class="side-page-name">{{ p.name }}</span>
              <span class="side-page-code">{{ p.code }}</span>
              <span v-if="dirtyByPage[p.code]" class="side-dirty">{{ dirtyByPage[p.code] }}</span>
            </button>
          </div>
        </div>
        <div v-if="plannedSubsystems.length" class="side-planned">
          待接入子系统：{{ plannedNames }}
        </div>
      </aside>

      <section class="config-main">
        <template v-if="filteredPage">
          <div class="main-head">
            <h3>
              {{ filteredPage.name }}
              <span class="main-code">{{ filteredPage.code }}</span>
            </h3>
            <p v-if="filteredPage.description">{{ filteredPage.description }}</p>
          </div>

          <div v-if="!filteredPage.sections.length" class="empty-tip">
            当前页面没有可编辑的绑点或设备{{ search ? '（或没有匹配搜索条件）' : '' }}
          </div>

          <div v-for="sec in filteredPage.sections" :key="sec.code" class="section-block">
            <div class="section-head">
              <div class="section-name-field">
                <span class="section-name-label">区块名称</span>
                <input
                  v-model="draft[filteredPage.code][sec.code].__name"
                  class="field-input section-name-input"
                  :class="{
                    empty: sectionNameInvalid(filteredPage.code, sec.code),
                    changed: sectionNameChanged(filteredPage.code, sec.code)
                  }"
                  type="text"
                  spellcheck="false"
                  autocomplete="off"
                  placeholder="请输入区块名称"
                  @keydown.enter.prevent
                />
                <button
                  v-if="!sectionNameIsDefault(filteredPage.code, sec)"
                  type="button"
                  class="field-reset section-name-reset"
                  title="恢复内置默认区块名称"
                  @click="resetSectionName(filteredPage.code, sec)"
                >
                  默认
                </button>
              </div>
              <div class="section-actions">
                <template v-if="sec.kind === 'devices'">
                  <span class="section-count">{{ deviceCount(filteredPage.code, sec.code) }} {{ sec.deviceList.unit || '台' }}设备</span>
                  <button class="section-btn" type="button" title="恢复为内置默认设备列表" @click="resetDeviceSection(filteredPage, sec)">恢复默认设备</button>
                  <button class="section-btn primary" type="button" @click="addDevice(filteredPage, sec)">+ {{ sec.deviceList.addLabel || '添加设备' }}</button>
                </template>
                <span v-else class="section-count">{{ sec.bindings.length }} 个绑定</span>
              </div>
            </div>

            <template v-if="sec.kind === 'devices'">
              <div
                v-for="dev in visibleDevices(filteredPage, sec)"
                :key="dev.id"
                :class="['binding-card', 'device-card', { dirty: deviceDirty(filteredPage.code, sec.code, dev) }]"
              >
                <div class="binding-head">
                  <span class="binding-name">{{ dev.label || '未命名设备' }}</span>
                  <span class="binding-widget">{{ sec.deviceList.widget }}</span>
                  <div class="device-head-actions">
                    <span v-if="isNewDevice(filteredPage.code, sec.code, dev)" class="binding-tag changed">新增</span>
                    <span v-else-if="deviceDirty(filteredPage.code, sec.code, dev)" class="binding-tag changed">已修改</span>
                    <button class="device-delete" type="button" @click="removeDevice(filteredPage, sec, dev)">删除</button>
                  </div>
                </div>

                <div class="binding-fields">
                  <div class="field-row">
                    <div class="field-meta">
                      <span class="field-label">设备名称</span>
                      <span class="field-key">label</span>
                    </div>
                    <div class="field-control">
                      <input
                        class="field-input"
                        :class="{
                          empty: deviceLabelInvalid(dev),
                          changed: deviceLabelChanged(filteredPage.code, sec.code, dev)
                        }"
                        type="text"
                        spellcheck="false"
                        autocomplete="off"
                        :value="dev.label"
                        placeholder="请输入设备名称"
                        @input="onDeviceLabelInput(dev, $event)"
                      />
                    </div>
                  </div>

                  <div v-for="tf in sec.textFields" :key="tf.key" class="field-row">
                    <div class="field-meta">
                      <span class="field-label">{{ tf.label }}</span>
                      <span class="field-key">{{ tf.key }}</span>
                    </div>
                    <div class="field-control">
                      <input
                        class="field-input"
                        :class="{ changed: deviceTextChanged(filteredPage.code, sec.code, dev, tf) }"
                        type="text"
                        spellcheck="false"
                        autocomplete="off"
                        :value="deviceTextValue(dev, tf)"
                        :placeholder="'请输入' + tf.label"
                        @input="onDeviceTextInput(dev, tf, $event)"
                      />
                    </div>
                  </div>

                  <div v-for="f in sec.fields" :key="f.key" class="field-row">
                    <div class="field-meta">
                      <span class="field-label">{{ f.label }}</span>
                      <span class="field-key">{{ f.path.length === 1 ? 'xid' : f.key.replace(/^config\./, '') }}</span>
                    </div>
                    <div class="field-control">
                      <input
                        class="field-input"
                        :class="{
                          empty: deviceFieldInvalid(dev, f),
                          changed: deviceFieldChanged(filteredPage.code, sec.code, dev, f)
                        }"
                        type="text"
                        spellcheck="false"
                        autocomplete="off"
                        :value="deviceFieldValue(dev, f)"
                        placeholder="请输入 xid"
                        :title="f.key"
                        @input="onDeviceFieldInput(dev, f, $event)"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div v-if="visibleDevices(filteredPage, sec).length === 0" class="empty-tip">
                暂无设备{{ search ? '（或没有匹配搜索条件）' : '，点击右上角「' + (sec.deviceList.addLabel || '添加设备') + '」新增' }}
              </div>
            </template>

            <template v-else>
              <div
                v-for="bm in sec.bindings"
                :key="sec.code + '-' + bm.index"
                :class="['binding-card', { dirty: bindingDirty(filteredPage.code, sec.code, bm) }]"
              >
                <div class="binding-head">
                  <span class="binding-name">{{ bindingDisplayName(filteredPage.code, sec.code, bm) }}</span>
                  <span v-if="bm.widget" class="binding-widget">{{ bm.widget }}</span>
                  <span v-if="bindingDirty(filteredPage.code, sec.code, bm)" class="binding-tag changed">已修改</span>
                  <span v-else-if="bindingAllDefault(filteredPage.code, sec.code, bm)" class="binding-tag default">默认</span>
                </div>

                <div class="binding-fields">
                  <div v-for="f in bm.fields" :key="f.key" class="field-row">
                    <div class="field-meta">
                      <span class="field-label">{{ f.label }}</span>
                      <span class="field-key">
                        {{ f.kind === 'xid' && f.path.length === 1 ? 'xid' : (f.kind === 'refXids' ? 'refXids' : (f.kind === 'refXid' ? 'refXid' : f.key.replace(/^config\./, ''))) }}
                      </span>
                    </div>
                    <div class="field-control">
                      <input
                        v-model="draft[filteredPage.code][sec.code][bm.index][f.key]"
                        :class="['field-input', {
                          empty: fieldInvalid(filteredPage.code, sec.code, bm.index, f),
                          changed: fieldChanged(filteredPage.code, sec.code, bm.index, f)
                        }]"
                        type="text"
                        spellcheck="false"
                        autocomplete="off"
                        :placeholder="f.kind === 'label' ? '请输入名称' : (f.kind === 'refXids' ? '多个用逗号分隔，如 11,12' : '请输入 xid')"
                        :title="f.key"
                      />
                      <button
                        v-if="!fieldIsDefault(filteredPage.code, sec.code, bm.index, f)"
                        type="button"
                        class="field-reset"
                        title="恢复内置默认值"
                        @click="resetField(filteredPage.code, sec.code, bm.index, f)"
                      >
                        默认
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </template>
          </div>
        </template>
        <div v-else class="empty-tip">请选择左侧页面</div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.config-page {
  height: 100%;
  box-sizing: border-box;
  padding: 14px 18px 16px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.config-top {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 10px;
}
.config-heading h2 {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: var(--text-primary);
  letter-spacing: 2px;
}
.config-heading p {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--text-muted);
}
.config-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}
.dirty-badge {
  padding: 4px 10px;
  border-radius: 12px;
  background: rgba(255, 193, 7, 0.14);
  border: 1px solid rgba(255, 193, 7, 0.35);
  color: #ffc107;
  font-size: 12px;
  white-space: nowrap;
}
.cfg-btn {
  height: 34px;
  padding: 0 16px;
  border-radius: 4px;
  font-family: var(--font-body);
  font-size: 13px;
  cursor: pointer;
  transition: all var(--transition-fast);
  white-space: nowrap;
}
.cfg-btn.ghost {
  background: transparent;
  border: 1px solid var(--border-color);
  color: var(--text-secondary);
}
.cfg-btn.ghost:hover:not(:disabled) {
  border-color: var(--border-glow);
  color: var(--text-accent);
  background: rgba(0, 150, 255, 0.08);
}
.cfg-btn.primary {
  background: linear-gradient(90deg, #1c7ed6, #35a2ff);
  border: 1px solid transparent;
  color: #fff;
}
.cfg-btn.primary:hover:not(:disabled) { filter: brightness(1.1); }
.cfg-btn:disabled { opacity: 0.55; cursor: not-allowed; }

.cfg-notice {
  flex-shrink: 0;
  margin-bottom: 10px;
  padding: 8px 12px;
  border-radius: 4px;
  font-size: 13px;
  line-height: 1.5;
}
.cfg-notice.success {
  background: rgba(0, 214, 143, 0.1);
  border: 1px solid rgba(0, 214, 143, 0.35);
  color: #6ff0bd;
}
.cfg-notice.error {
  background: rgba(255, 61, 79, 0.1);
  border: 1px solid rgba(255, 61, 79, 0.35);
  color: #ff8a95;
}
.cfg-notice.info {
  background: rgba(0, 180, 255, 0.1);
  border: 1px solid rgba(0, 180, 255, 0.35);
  color: var(--text-accent);
}

.api-config {
  flex-shrink: 0;
  margin-bottom: 10px;
  padding: 10px 12px;
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
}
.api-config-head {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--text-accent);
  font-weight: 600;
}
.api-config-tip {
  font-size: 12px;
  color: var(--text-muted);
  font-weight: 400;
}
.api-config-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1.15fr) auto;
  gap: 10px 14px;
  align-items: end;
}
.api-field {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.api-label {
  margin-bottom: 4px;
  font-size: 12px;
  color: var(--text-secondary);
}
.api-check {
  display: flex;
  align-items: center;
  gap: 6px;
  padding-bottom: 7px;
  font-size: 12px;
  color: var(--text-secondary);
  white-space: nowrap;
  cursor: pointer;
}
.api-check input { accent-color: var(--accent-color); }

.config-body {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 14px;
}
.config-side {
  width: 232px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
  padding: 12px;
  box-sizing: border-box;
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
}
.config-search {
  width: 100%;
  height: 32px;
  box-sizing: border-box;
  flex-shrink: 0;
  padding: 0 8px;
  border-radius: 4px;
  border: 1px solid var(--border-color);
  background: rgba(4, 15, 30, 0.8);
  color: var(--text-primary);
  font-size: 12px;
  outline: none;
}
.config-search:focus { border-color: var(--accent-color); }
.side-groups {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  margin-top: 8px;
  padding-right: 2px;
}
.side-group-title {
  margin: 10px 0 4px;
  font-size: 11px;
  letter-spacing: 1px;
  color: var(--text-muted);
}
.side-group:first-child .side-group-title { margin-top: 0; }
.side-page {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  box-sizing: border-box;
  padding: 7px 8px;
  margin-bottom: 3px;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: var(--text-secondary);
  font-family: var(--font-body);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition: all var(--transition-fast);
}
.side-page:hover {
  background: rgba(0, 150, 255, 0.08);
  color: var(--text-primary);
}
.side-page.active {
  color: #fff;
  border-color: var(--border-active);
  background: rgba(0, 180, 255, 0.15);
}
.side-page-name {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.side-page-code {
  font-family: var(--font-digital);
  font-size: 10px;
  color: var(--text-muted);
}
.side-dirty {
  flex-shrink: 0;
  min-width: 16px;
  height: 16px;
  line-height: 16px;
  padding: 0 4px;
  border-radius: 8px;
  background: rgba(255, 193, 7, 0.2);
  color: #ffc107;
  font-size: 10px;
  text-align: center;
}
.side-planned {
  flex-shrink: 0;
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px solid rgba(0, 180, 255, 0.12);
  font-size: 11px;
  line-height: 1.6;
  color: var(--text-muted);
}
.config-main {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  padding: 16px 18px;
  box-sizing: border-box;
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
}
.main-head h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
  letter-spacing: 1px;
}
.main-code {
  margin-left: 8px;
  font-family: var(--font-digital);
  font-size: 11px;
  font-weight: 400;
  color: var(--text-muted);
  letter-spacing: 0;
}
.main-head p {
  margin: 6px 0 0;
  font-size: 12px;
  color: var(--text-muted);
  line-height: 1.5;
}
.section-block { margin-top: 18px; }
.section-head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 8px;
  margin-bottom: 10px;
  border-bottom: 1px solid rgba(0, 180, 255, 0.15);
}
.section-name-field {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}
.section-name-label {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--text-muted);
}
.section-name-input {
  flex: 0 1 260px;
  height: 28px;
  font-family: var(--font-body);
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 1px;
  color: var(--text-accent);
}
.section-name-reset { height: 28px; }
.section-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.section-count {
  font-size: 12px;
  color: var(--text-muted);
}
.section-btn {
  height: 26px;
  padding: 0 10px;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  background: transparent;
  color: var(--text-secondary);
  font-family: var(--font-body);
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
  transition: all var(--transition-fast);
}
.section-btn:hover {
  border-color: var(--border-glow);
  color: var(--text-accent);
  background: rgba(0, 150, 255, 0.08);
}
.section-btn.primary {
  background: linear-gradient(90deg, #1c7ed6, #35a2ff);
  border-color: transparent;
  color: #fff;
}
.section-btn.primary:hover { filter: brightness(1.1); }
.binding-card {
  margin-bottom: 10px;
  padding: 12px 14px;
  background: rgba(4, 15, 30, 0.45);
  border: 1px solid var(--border-color);
  border-left: 2px solid rgba(0, 180, 255, 0.3);
  border-radius: 6px;
}
.binding-card.dirty { border-left-color: #ffc107; }
.binding-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.binding-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-primary);
}
.binding-widget {
  padding: 1px 6px;
  border: 1px solid var(--border-color);
  border-radius: 3px;
  font-family: var(--font-digital);
  font-size: 10px;
  color: var(--text-muted);
}
.binding-tag {
  margin-left: auto;
  padding: 1px 8px;
  border-radius: 3px;
  font-size: 11px;
  white-space: nowrap;
}
.binding-tag.changed {
  background: rgba(255, 193, 7, 0.14);
  border: 1px solid rgba(255, 193, 7, 0.35);
  color: #ffc107;
}
.binding-tag.default {
  background: rgba(0, 180, 255, 0.08);
  border: 1px solid rgba(0, 180, 255, 0.2);
  color: var(--text-muted);
}
.device-head-actions {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.device-head-actions .binding-tag { margin-left: 0; }
.device-delete {
  height: 24px;
  padding: 0 9px;
  border: 1px solid rgba(255, 61, 79, 0.4);
  border-radius: 4px;
  background: rgba(255, 61, 79, 0.08);
  color: #ff8a95;
  font-family: var(--font-body);
  font-size: 11px;
  cursor: pointer;
  white-space: nowrap;
  transition: all var(--transition-fast);
}
.device-delete:hover {
  border-color: rgba(255, 61, 79, 0.75);
  background: rgba(255, 61, 79, 0.16);
  color: #ffb3ba;
}
.binding-fields {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 18px;
}
.field-row {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.field-meta {
  display: flex;
  align-items: baseline;
  gap: 6px;
  margin-bottom: 4px;
  min-width: 0;
}
.field-label {
  flex-shrink: 0;
  font-size: 12px;
  color: var(--text-secondary);
}
.field-key {
  min-width: 0;
  font-family: var(--font-digital);
  font-size: 10px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.field-control {
  display: flex;
  align-items: center;
  gap: 6px;
}
.field-input {
  flex: 1;
  min-width: 0;
  height: 32px;
  box-sizing: border-box;
  padding: 0 8px;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  background: rgba(2, 10, 22, 0.85);
  color: var(--text-primary);
  font-family: var(--font-digital);
  font-size: 13px;
  outline: none;
  transition: border-color 0.15s, background 0.15s;
}
.field-input:focus { border-color: var(--accent-color); }
.field-input.changed {
  border-color: rgba(255, 193, 7, 0.55);
  background: rgba(255, 193, 7, 0.05);
}
.field-input.empty {
  border-color: rgba(255, 61, 79, 0.75);
  background: rgba(255, 61, 79, 0.06);
}
.field-input::placeholder { color: var(--text-muted); }
.field-reset {
  flex-shrink: 0;
  height: 32px;
  padding: 0 8px;
  border: 1px solid var(--border-color);
  border-radius: 4px;
  background: transparent;
  color: var(--text-muted);
  font-size: 11px;
  font-family: var(--font-body);
  cursor: pointer;
  white-space: nowrap;
}
.field-reset:hover {
  border-color: var(--border-glow);
  color: var(--text-accent);
}
.empty-tip {
  padding: 40px 0;
  text-align: center;
  color: var(--text-muted);
  font-size: 13px;
}

@media (max-width: 1200px) {
  .binding-fields { grid-template-columns: 1fr; }
  .config-side { width: 190px; }
  .config-heading p { display: none; }
}
</style>
