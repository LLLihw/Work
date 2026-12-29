<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useRefreshInterval } from '../composables/useRefresh'
import { useDisplaySettings } from '../composables/useDisplaySettings'
import { subsystems, plannedSubsystems } from '../config/registry'
import { getBuildingConfig } from '../config/appConfig'
import UserMenu from './UserMenu.vue'

const buildingInfo = computed(() => getBuildingConfig())

const router = useRouter()
const route = useRoute()
const now = ref(new Date())
const isFullscreen = ref(false)
const showSettings = ref(false)
const settingsWrap = ref(null)
let clockTimer = null
let carouselTimer = null

const { interval, setIntervalVal, options: refreshOptions } = useRefreshInterval()
const {
  visibleCodes,
  visibleSubsystems,
  carouselEnabled,
  carouselInterval,
  toggleSubsystem,
  selectAll,
  clearAll,
  setCarouselEnabled,
  setCarouselInterval,
} = useDisplaySettings()

const plannedCount = plannedSubsystems.length
const plannedNames = plannedSubsystems.map(s => s.name).join('、')

// 顶部标签：楼宇总览 + 已勾选展示的子系统
const navItems = computed(() => [
  { path: '/', label: '楼宇总览', type: 'building' },
  ...visibleSubsystems.value.map(s => ({
    path: `/subsystem/${s.code}`,
    label: s.name,
    type: 'subsystem',
    code: s.code,
  })),
])

function isActive(item) {
  if (item.type === 'building') return route.path === '/'
  return route.path === item.path
}

function navigate(path) {
  router.push(path)
}

function onFsChange() {
  isFullscreen.value = !!document.fullscreenElement
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {})
  } else {
    document.exitFullscreen()
  }
}

function onRefreshChange(e) {
  setIntervalVal(Number(e.target.value))
}

function onDocumentClick(e) {
  if (!showSettings.value) return
  if (settingsWrap.value && !settingsWrap.value.contains(e.target)) {
    showSettings.value = false
  }
}

function onKeydown(e) {
  if (e.key === 'Escape') showSettings.value = false
}

// ---- 大屏自动轮播 ----
function startCarousel() {
  if (carouselTimer) {
    clearInterval(carouselTimer)
    carouselTimer = null
  }
  if (!carouselEnabled.value) return
  carouselTimer = setInterval(() => {
    if (showSettings.value || !carouselEnabled.value) return
    const list = visibleSubsystems.value
    if (!list.length) return
    const idx = list.findIndex(s => route.path === `/subsystem/${s.code}`)
    const next = list[(idx + 1) % list.length]
    if (next) router.push(`/subsystem/${next.code}`)
  }, carouselInterval.value)
}

watch(
  [carouselEnabled, carouselInterval, () => visibleSubsystems.value.map(s => s.code).join('|')],
  startCarousel
)

// 当前所在子系统被取消勾选时回到楼宇总览
watch(
  () => visibleCodes.value.slice(),
  codes => {
    if (route.path.startsWith('/subsystem/')) {
      const current = route.path.split('/')[2]
      if (!codes.includes(current)) router.push('/')
    }
  }
)

onMounted(() => {
  clockTimer = setInterval(() => { now.value = new Date() }, 1000)
  document.addEventListener('fullscreenchange', onFsChange)
  document.addEventListener('click', onDocumentClick)
  document.addEventListener('keydown', onKeydown)
  startCarousel()
})

onUnmounted(() => {
  clearInterval(clockTimer)
  if (carouselTimer) clearInterval(carouselTimer)
  document.removeEventListener('fullscreenchange', onFsChange)
  document.removeEventListener('click', onDocumentClick)
  document.removeEventListener('keydown', onKeydown)
})

const timeStr = () => {
  const d = now.value
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
</script>

<template>
  <header class="top-header">
    <div class="header-left">
      <div class="header-logo">
        <svg width="32" height="32" viewBox="0 0 32 32">
          <rect x="2" y="2" width="28" height="28" rx="4" fill="none" stroke="#00d4ff" stroke-width="1.5" />
          <circle cx="16" cy="16" r="6" fill="none" stroke="#00d4ff" stroke-width="1.2" />
          <line x1="16" y1="4" x2="16" y2="10" stroke="#00d4ff" stroke-width="1" />
          <line x1="16" y1="22" x2="16" y2="28" stroke="#00d4ff" stroke-width="1" />
          <line x1="4" y1="16" x2="10" y2="16" stroke="#00d4ff" stroke-width="1" />
          <line x1="22" y1="16" x2="28" y2="16" stroke="#00d4ff" stroke-width="1" />
        </svg>
      </div>
      <h1 class="header-title">{{ buildingInfo.title }}</h1>
      <span class="header-building">{{ buildingInfo.name }}</span>
    </div>

    <nav class="header-nav">
      <button
        v-for="item in navItems"
        :key="item.path"
        :class="['nav-btn', { active: isActive(item) }]"
        @click="navigate(item.path)"
      >
        {{ item.label }}
      </button>
    </nav>

    <div class="header-right">
      <div class="refresh-selector">
        <span class="refresh-label">刷新</span>
        <select class="refresh-select" :value="interval" @change="onRefreshChange">
          <option v-for="opt in refreshOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
        </select>
      </div>

      <button class="fs-btn" @click="toggleFullscreen" :title="isFullscreen ? '退出全屏' : '全屏显示'">
        <svg v-if="!isFullscreen" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="15 3 21 3 21 9"/>
          <polyline points="9 21 3 21 3 15"/>
          <line x1="21" y1="3" x2="14" y2="10"/>
          <line x1="3" y1="21" x2="10" y2="14"/>
        </svg>
        <svg v-else width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polyline points="4 8 4 3 9 3"/>
          <polyline points="20 16 20 21 15 21"/>
          <line x1="4" y1="3" x2="11" y2="10"/>
          <line x1="20" y1="21" x2="13" y2="14"/>
        </svg>
        <span class="fs-text">{{ isFullscreen ? '退出全屏' : '全屏' }}</span>
      </button>

      <div ref="settingsWrap" class="settings-wrap">
        <button :class="['settings-btn', { active: showSettings }]" @click="showSettings = !showSettings" title="展示设置">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <line x1="4" y1="21" x2="4" y2="14"/>
            <line x1="4" y1="10" x2="4" y2="3"/>
            <line x1="12" y1="21" x2="12" y2="12"/>
            <line x1="12" y1="8" x2="12" y2="3"/>
            <line x1="20" y1="21" x2="20" y2="16"/>
            <line x1="20" y1="12" x2="20" y2="3"/>
            <line x1="1" y1="14" x2="7" y2="14"/>
            <line x1="9" y1="8" x2="15" y2="8"/>
            <line x1="17" y1="16" x2="23" y2="16"/>
          </svg>
          <span>展示设置</span>
        </button>

        <div v-if="showSettings" class="settings-panel">
          <div class="sp-header">
            <span class="sp-title">展示设置</span>
            <button class="sp-close" @click="showSettings = false" title="关闭">×</button>
          </div>

          <div class="sp-section">
            <div class="sp-subtitle">显示的子系统</div>
            <div class="sp-list">
              <label v-for="s in subsystems" :key="s.code" class="sp-check">
                <input type="checkbox" :checked="visibleCodes.includes(s.code)" @change="toggleSubsystem(s.code)" />
                <span class="sp-icon">{{ s.icon }}</span>
                <span class="sp-name">{{ s.name }}</span>
                <span class="sp-code">{{ s.code }}</span>
              </label>
            </div>
            <div class="sp-actions">
              <button class="sp-link" @click="selectAll">全选</button>
              <button class="sp-link" @click="clearAll">清空</button>
            </div>
            <div v-if="plannedCount" class="sp-hint">
              另有 {{ plannedCount }} 个子系统待接入：{{ plannedNames }}
            </div>
          </div>

          <div class="sp-section sp-section-row">
            <label class="sp-switch">
              <input type="checkbox" :checked="carouselEnabled" @change="setCarouselEnabled($event.target.checked)" />
              <span>大屏自动轮播</span>
            </label>
            <div v-if="carouselEnabled" class="sp-interval">
              <span>间隔</span>
              <select :value="carouselInterval" @change="setCarouselInterval(Number($event.target.value))">
                <option :value="10000">10s</option>
                <option :value="15000">15s</option>
                <option :value="30000">30s</option>
                <option :value="60000">60s</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      <span class="header-time">{{ timeStr() }}</span>

      <UserMenu />
    </div>
  </header>
</template>

<style scoped>
.top-header {
  height: var(--header-h);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  /* backdrop-filter 不支持时的兜底（Android Chrome 80） */
  background: linear-gradient(180deg, rgba(8, 28, 55, 0.98) 0%, rgba(8, 20, 40, 0.95) 100%);
  border-bottom: 1px solid var(--border-color);
  position: relative;
  z-index: 10;
  backdrop-filter: blur(10px);
}
.header-left {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}
.header-left > * + * { margin-left: 14px; }
.header-logo {
  display: flex;
  align-items: center;
}
.header-title {
  font-size: 24px;
  font-weight: 700;
  color: var(--text-accent);
  letter-spacing: 6px;
  background: linear-gradient(90deg, #00d4ff, #0088ff);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
  white-space: nowrap;
}
.header-building {
  font-size: 13px;
  color: var(--text-muted);
  letter-spacing: 2px;
  padding: 3px 10px;
  border: 1px solid rgba(0, 180, 255, 0.2);
  border-radius: 12px;
  white-space: nowrap;
}
.header-nav {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  margin: 0 18px;
  overflow-x: auto;
  scrollbar-width: none;
}
.header-nav::-webkit-scrollbar { display: none; }
.header-nav > * + * { margin-left: 6px; }
.nav-btn {
  flex-shrink: 0;
  background: transparent;
  border: 1px solid transparent;
  color: var(--text-secondary);
  padding: 8px 14px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 15px;
  font-family: var(--font-body);
  transition: all var(--transition-fast);
  letter-spacing: 1px;
  white-space: nowrap;
}
.nav-btn:hover {
  color: var(--text-accent);
  border-color: rgba(0, 180, 255, 0.3);
  background: rgba(0, 150, 255, 0.08);
}
.nav-btn.active {
  color: #fff;
  border-color: var(--border-active);
  background: rgba(0, 180, 255, 0.15);
  box-shadow: 0 0 12px rgba(0, 180, 255, 0.2);
}
.header-right {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}
.header-right > * + * { margin-left: 16px; }
.refresh-selector {
  display: flex;
  align-items: center;
}
.refresh-selector > * + * { margin-left: 6px; }
.refresh-label {
  font-size: 14px;
  color: var(--text-muted);
  letter-spacing: 1px;
}
.refresh-select {
  background: var(--bg-widget);
  border: 1px solid var(--border-color);
  color: var(--text-accent);
  padding: 5px 8px;
  border-radius: var(--radius-sm);
  font-family: var(--font-digital);
  font-size: 14px;
  cursor: pointer;
  outline: none;
  transition: border-color var(--transition-fast);
}
.refresh-select:hover,
.refresh-select:focus {
  border-color: var(--border-glow);
}
.refresh-select option {
  background: #081428;
  color: var(--text-primary);
}
.fs-btn {
  display: flex;
  align-items: center;
  background: transparent;
  border: 1px solid rgba(0, 180, 255, 0.3);
  color: var(--text-secondary);
  padding: 5px 12px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-family: var(--font-body);
  font-size: 14px;
  transition: all var(--transition-fast);
}
.fs-btn > * + * { margin-left: 6px; }
.fs-btn:hover {
  border-color: var(--border-glow);
  color: var(--text-accent);
  background: rgba(0, 150, 255, 0.1);
  box-shadow: 0 0 10px rgba(0, 180, 255, 0.2);
}
.fs-text { letter-spacing: 1px; }
.header-time {
  font-family: var(--font-digital);
  font-size: 18px;
  color: var(--text-secondary);
  letter-spacing: 3px;
  white-space: nowrap;
}

/* ---- 展示设置 ---- */
.settings-wrap { position: relative; }
.settings-btn {
  display: flex;
  align-items: center;
  background: transparent;
  border: 1px solid rgba(0, 180, 255, 0.3);
  color: var(--text-secondary);
  padding: 5px 12px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-family: var(--font-body);
  font-size: 14px;
  transition: all var(--transition-fast);
}
.settings-btn > * + * { margin-left: 6px; }
.settings-btn:hover,
.settings-btn.active {
  border-color: var(--border-glow);
  color: var(--text-accent);
  background: rgba(0, 150, 255, 0.1);
  box-shadow: 0 0 10px rgba(0, 180, 255, 0.2);
}
.settings-panel {
  position: absolute;
  top: calc(100% + 14px);
  right: 0;
  width: 340px;
  padding: 14px 16px;
  background: rgba(8, 28, 55, 0.98);
  border: 1px solid var(--border-glow);
  border-radius: var(--radius-md);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5), 0 0 20px rgba(0, 150, 255, 0.15);
  z-index: 30;
  color: var(--text-primary);
  text-align: left;
}
.sp-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 10px;
  border-bottom: 1px solid rgba(0, 180, 255, 0.15);
}
.sp-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-accent);
  letter-spacing: 2px;
}
.sp-close {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
  padding: 0 4px;
}
.sp-close:hover { color: var(--text-primary); }
.sp-section {
  padding: 12px 0 0;
}
.sp-section + .sp-section {
  margin-top: 12px;
  border-top: 1px solid rgba(0, 180, 255, 0.12);
}
.sp-subtitle {
  font-size: 13px;
  color: var(--text-muted);
  letter-spacing: 1px;
  margin-bottom: 6px;
}
.sp-list {
  max-height: 250px;
  overflow-y: auto;
}
.sp-check {
  display: flex;
  align-items: center;
  padding: 7px 4px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 14px;
  color: var(--text-secondary);
}
.sp-check:hover { background: rgba(0, 150, 255, 0.08); }
.sp-check input {
  margin-right: 8px;
  accent-color: #00d4ff;
  cursor: pointer;
}
.sp-icon {
  width: 22px;
  height: 22px;
  margin-right: 8px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  color: var(--text-accent);
  background: rgba(0, 180, 255, 0.12);
  flex-shrink: 0;
}
.sp-name {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sp-code {
  font-family: var(--font-digital);
  font-size: 11px;
  color: var(--text-muted);
  margin-left: 8px;
}
.sp-actions {
  display: flex;
  margin-top: 6px;
}
.sp-actions > * + * { margin-left: 14px; }
.sp-link {
  background: transparent;
  border: none;
  color: var(--text-accent);
  font-size: 13px;
  cursor: pointer;
  padding: 2px 0;
  font-family: var(--font-body);
}
.sp-link:hover { text-decoration: underline; }
.sp-hint {
  margin-top: 8px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-muted);
}
.sp-section-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
}
.sp-switch {
  display: flex;
  align-items: center;
  cursor: pointer;
  font-size: 14px;
  color: var(--text-secondary);
}
.sp-switch input {
  margin-right: 8px;
  accent-color: #00d4ff;
  cursor: pointer;
}
.sp-interval {
  display: flex;
  align-items: center;
  font-size: 13px;
  color: var(--text-muted);
}
.sp-interval > * + * { margin-left: 6px; }
.sp-interval select {
  background: var(--bg-widget);
  border: 1px solid var(--border-color);
  color: var(--text-accent);
  padding: 3px 6px;
  border-radius: var(--radius-sm);
  font-family: var(--font-digital);
  font-size: 13px;
  outline: none;
  cursor: pointer;
}
.sp-interval select option {
  background: #081428;
  color: var(--text-primary);
}

@media (max-width: 1600px) {
  .top-header { padding: 0 14px; }
  .header-title { font-size: 20px; letter-spacing: 3px; }
  .header-building { display: none; }
  .header-left > * + * { margin-left: 10px; }
  .nav-btn { padding: 7px 10px; font-size: 14px; letter-spacing: 0; }
  .header-nav { margin: 0 10px; }
  .header-time { font-size: 15px; letter-spacing: 1px; }
  .header-right > * + * { margin-left: 10px; }
  .fs-text { display: none; }
}
@media (max-width: 1400px) {
  .header-time { display: none; }
  .header-nav { margin: 0 6px; }
}
</style>
