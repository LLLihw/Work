import { computed, ref } from 'vue'
import { subsystems } from '../config/registry.js'

/**
 * 展示端设置（操作员可按需勾选要展示的子系统，并控制大屏轮播）
 * 状态保存在 localStorage，刷新页面后保留。
 */
const VISIBLE_KEY = 'ibms.display.visible-subsystems'
const CAROUSEL_KEY = 'ibms.display.carousel'
const CAROUSEL_INTERVAL_KEY = 'ibms.display.carousel-interval'

const readyCodes = subsystems.map(s => s.code)

function readVisible() {
  try {
    const raw = localStorage.getItem(VISIBLE_KEY)
    if (raw == null) return [...readyCodes]
    const arr = JSON.parse(raw)
    if (!Array.isArray(arr)) return [...readyCodes]
    const filtered = arr.filter(code => readyCodes.includes(code))
    // 场景切换后旧配置全部失效时，恢复默认全选
    if (arr.length > 0 && filtered.length === 0) return [...readyCodes]
    return filtered
  } catch {
    return [...readyCodes]
  }
}

function readCarouselEnabled() {
  try {
    return localStorage.getItem(CAROUSEL_KEY) === '1'
  } catch {
    return false
  }
}

function readCarouselInterval() {
  try {
    const v = Number(localStorage.getItem(CAROUSEL_INTERVAL_KEY))
    return Number.isFinite(v) && v >= 5000 ? v : 15000
  } catch {
    return 15000
  }
}

const visibleCodes = ref(readVisible())
const carouselEnabled = ref(readCarouselEnabled())
const carouselInterval = ref(readCarouselInterval())

const visibleSubsystems = computed(() =>
  subsystems.filter(s => visibleCodes.value.includes(s.code))
)

function persistVisible() {
  try {
    localStorage.setItem(VISIBLE_KEY, JSON.stringify(visibleCodes.value))
  } catch {}
}

function toggleSubsystem(code) {
  const set = new Set(visibleCodes.value)
  if (set.has(code)) set.delete(code)
  else set.add(code)
  // 保持子系统清单顺序
  visibleCodes.value = readyCodes.filter(c => set.has(c))
  persistVisible()
}

function selectAll() {
  visibleCodes.value = [...readyCodes]
  persistVisible()
}

function clearAll() {
  visibleCodes.value = []
  persistVisible()
}

function setCarouselEnabled(v) {
  carouselEnabled.value = !!v
  try {
    localStorage.setItem(CAROUSEL_KEY, v ? '1' : '0')
  } catch {}
}

function setCarouselInterval(ms) {
  const v = Number(ms)
  if (!Number.isFinite(v) || v < 5000) return
  carouselInterval.value = v
  try {
    localStorage.setItem(CAROUSEL_INTERVAL_KEY, String(v))
  } catch {}
}

export function useDisplaySettings() {
  return {
    visibleCodes,
    visibleSubsystems,
    carouselEnabled,
    carouselInterval,
    toggleSubsystem,
    selectAll,
    clearAll,
    setCarouselEnabled,
    setCarouselInterval,
  }
}
