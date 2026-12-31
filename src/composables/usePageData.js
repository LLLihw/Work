import { ref, computed, onMounted, onUnmounted, watch, isRef, toValue } from 'vue'
import { getPageConfig } from '../config/registry.js'
import { getConfigRevision } from '../config/appConfig.js'
import { fetchPointValues, fetchPointHistory, fetchActiveAlarms, fetchDailyAlarmCount } from '../api/index.js'
import { useRefreshInterval } from './useRefresh.js'

/**
 * 页面数据驱动 composable
 *
 * 用法: const { sections, page, loading, alarmData } = usePageData('overview')
 *        const { sections, page, loading, alarmData } = usePageData(computed(() => `cold-aisle-${id}`))
 *
 * 支持字符串或 ref/computed 作为参数（用于动态 pageCode）。
 */
export function usePageData(pageCodeOrRef) {
  const page = ref(null)
  const loading = ref(true)
  const error = ref(null)
  const alarmData = ref([])
  const enrichedSections = ref([])
  let refreshTimer = null

  const { interval } = useRefreshInterval()

  // ---- helper: resolve pageCode ----
  function resolvePageCode() {
    return isRef(pageCodeOrRef) ? toValue(pageCodeOrRef) : pageCodeOrRef
  }

  // ---- helper: reload config ----
  function reloadConfig() {
    const code = resolvePageCode()
    const cfg = getPageConfig(code)
    if (!cfg) {
      error.value = `未找到页面配置: ${code}`
      page.value = null
      return false
    }
    page.value = cfg
    error.value = null
    return true
  }

  // ---- xid 收集 ----
  function digXids(obj, set) {
    if (!obj) return
    if (typeof obj === 'string' && !obj.startsWith('_') && obj.length > 4) {
      set.add(obj)
    } else if (Array.isArray(obj)) {
      obj.forEach(v => digXids(v, set))
    } else if (typeof obj === 'object') {
      Object.values(obj).forEach(v => digXids(v, set))
    }
  }

  function digXidsToList(obj, list) {
    if (!obj) return
    if (typeof obj === 'string' && !obj.startsWith('_') && obj.length > 4 && !list.includes(obj)) {
      // 只收集纯数字 xid，过滤掉 type 标签等非 xid 字符串
      if (/^\d+$/.test(obj)) list.push(obj)
    } else if (Array.isArray(obj)) {
      obj.forEach(v => digXidsToList(v, list))
    } else if (typeof obj === 'object') {
      Object.values(obj).forEach(v => digXidsToList(v, list))
    }
  }

  /** 递归解析 config 中子 xid 的值，映射到 binding._xxx */
  function resolveConfigSubXids(binding, config, valuesMap) {
    if (!config || typeof config !== 'object') return
    for (const [key, val] of Object.entries(config)) {
      if (key.endsWith('Xid')) continue  // 已由上层处理
      if (typeof val === 'string' && val.length >= 6 && !val.startsWith('_')) {
        const r = valuesMap[val]
        if (r) binding['_' + key] = r.value
      } else if (typeof val === 'object' && !Array.isArray(val)) {
        // 嵌套对象（如 phases: { a: '...', b: '...', c: '...' }）
        const nested = {}
        let hasVal = false
        for (const [nk, nv] of Object.entries(val)) {
          if (typeof nv === 'string' && nv.length >= 6 && !nv.startsWith('_')) {
            const nr = valuesMap[nv]
            if (nr) { nested[nk] = nr.value; hasVal = true }
          }
        }
        if (hasVal) binding['_' + key] = nested
      }
    }
  }

  function needsHistory(binding) {
    return binding.widget === 'trend-chart'
  }

  function computeStatus(value, binding) {
    if (value == null) return 'offline'
    const v = typeof value === 'object' ? value.value : value
    if (typeof v !== 'number') return 'normal'
    if (binding.alarmThreshold != null && v >= binding.alarmThreshold) return 'alarm'
    if (binding.warningThreshold != null && v >= binding.warningThreshold) return 'warning'
    return 'normal'
  }

  // ---- 核心数据加载 ----
  async function loadData() {
    const cfg = page.value
    if (!cfg) return

    try {
      const realtimeXids = []
      const historyBindings = []

      for (const sec of cfg.sections) {
        for (const b of sec.bindings) {
          if (b._hidden) continue
          if (b.xid && !b.xid.startsWith('_') && b.widget !== 'trend-chart') {
            if (!realtimeXids.includes(b.xid)) realtimeXids.push(b.xid)
          }
          if (b.config) digXidsToList(b.config, realtimeXids)
          if (needsHistory(b)) historyBindings.push(b)
        }
      }

      // 从告警 section 中提取 refXid / refXids 用于区域或子系统过滤
      let alarmRefXid = null
      for (const sec of cfg.sections) {
        const alarmB = sec.bindings.find(b => b.xid === '_active_alarms_')
        if (alarmB?.config) {
          if (Array.isArray(alarmB.config.refXids) && alarmB.config.refXids.length > 0) {
            alarmRefXid = alarmB.config.refXids
          } else if (alarmB.config.refXid) {
            alarmRefXid = alarmB.config.refXid
          }
          if (alarmRefXid != null) break
        }
      }

      // 并行: 实时值 + 告警 + 每日告警趋势
      let alarmTrendPromise = Promise.resolve({ points: [] })
      for (const sec of cfg.sections) {
        const trendB = sec.bindings.find(b => b.xid === '_alarm_trend_')
        if (trendB) {
          alarmTrendPromise = fetchDailyAlarmCount((trendB.config && trendB.config.range) || '30d')
          break
        }
      }
      const [valuesMap, alarms, alarmTrendMap] = await Promise.all([
        realtimeXids.length > 0 ? fetchPointValues(realtimeXids) : Promise.resolve({}),
        fetchActiveAlarms(alarmRefXid),
        alarmTrendPromise
      ])
      alarmData.value = alarms

      // 历史数据
      const historyResults = await Promise.all(
        historyBindings.map(b =>
          fetchPointHistory(b.xid, (b.config && b.config.range) || '24h')
            .then(data => ({ xid: b.xid, points: data && data.points }))
            .catch(() => ({ xid: b.xid, points: null }))
        )
      )
      const historyMap = {}
      for (const { xid, points } of historyResults) {
        if (points) historyMap[xid] = points
      }

      // 值合并
      const sections = JSON.parse(JSON.stringify(cfg.sections))
      for (const sec of sections) {
        for (const b of sec.bindings) {
          if (b._hidden) continue
          if (b.xid && !b.xid.startsWith('_')) {
            const val = valuesMap[b.xid]
            if (val) {
              b._value = val.value
              b._unit = val.unit || b.unit || ''
              b._status = val.status || computeStatus(val.value, b)
            }
            if (needsHistory(b) && historyMap[b.xid]) {
              b._history = historyMap[b.xid]
            }
          }
          if (b.xid === '_alarm_trend_') {
            b._history = alarmTrendMap.points || []
          }
          // 解析 config 中的子 xid（如 tempXid, humiXid），将值挂到 binding 上
          // 同时解析复合组件（ups-card, pdu-card 等）的 config 子 xid
          if (b.config) {
            // 1) 以 Xid 结尾的 key：映射为 _xxxValue / _xxxUnit / _xxxStatus
            for (const [key, subXid] of Object.entries(b.config)) {
              if (key.endsWith('Xid') && typeof subXid === 'string' && !subXid.startsWith('_')) {
                const subVal = valuesMap[subXid]
                const field = key.slice(0, -3)
                const propKey = '_' + field + 'Value'
                if (subVal) {
                  b[propKey] = subVal.value
                  b['_' + field + 'Unit'] = subVal.unit || ''
                  b['_' + field + 'Status'] = subVal.status || 'normal'
                }
              }
            }
            // 2) 通用 config 子 xid 解析（ups-card/pdu-card 等复合组件）
            resolveConfigSubXids(b, b.config, valuesMap)
          }
        }
      }

      enrichedSections.value = sections
      loading.value = false
    } catch (e) {
      console.error(`[usePageData] 加载失败 (${resolvePageCode()}):`, e)
      error.value = e.message
      loading.value = false
    }
  }

  // ---- 生命周期 ----
  function startRefresh() {
    clearInterval(refreshTimer)
    if (!reloadConfig()) {
      loading.value = false
      return
    }
    loading.value = true
    loadData()
    refreshTimer = setInterval(loadData, interval.value)
  }

  onMounted(startRefresh)
  onUnmounted(() => clearInterval(refreshTimer))
  watch(interval, startRefresh)

  // 若 pageCode 是 ref，监听其变化
  if (isRef(pageCodeOrRef)) {
    watch(() => toValue(pageCodeOrRef), () => startRefresh())
  }

  // 配置保存后（appConfig revision 变化）立即重新加载页面配置与数据
  watch(() => getConfigRevision(), () => startRefresh())

  // ---- zone 分组 ----
  const zones = computed(() => {
    const groups = { left: [], center: [], right: [] }
    for (const sec of enrichedSections.value) {
      (groups[sec.zone] || groups.center).push(sec)
    }
    for (const key of Object.keys(groups)) {
      groups[key].sort((a, b) => (a.sort || 0) - (b.sort || 0))
    }
    return groups
  })

  /** 仅刷新页面数据（控制指令下发后立即拉取最新状态，不重置加载态） */
  async function refresh() {
    if (!page.value) return
    await loadData()
  }

  return {
    page,
    sections: enrichedSections,
    zones,
    loading,
    error,
    alarmData,
    refresh,
  }
}
