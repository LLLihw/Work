<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useRefreshInterval } from '../composables/useRefresh'
import { navPages } from '../config/pageBindings.js'

const router = useRouter()
const route = useRoute()
const now = ref(new Date())
const isFullscreen = ref(false)
let timer

const { interval, setIntervalVal, options: refreshOptions } = useRefreshInterval()

onMounted(() => {
  timer = setInterval(() => { now.value = new Date() }, 1000)
  document.addEventListener('fullscreenchange', onFsChange)
})
onUnmounted(() => {
  clearInterval(timer)
  document.removeEventListener('fullscreenchange', onFsChange)
})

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

const timeStr = () => {
  const d = now.value
  const pad = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

const navItems = navPages.map(p => ({ path: p.path, label: p.label }))

function isActive(path) {
  if (path === '/') return route.path === '/'
  return route.path.startsWith(path)
}

function navigate(path) {
  router.push(path)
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
      <h1 class="header-title">数据中心动环监控系统</h1>
    </div>

    <nav class="header-nav">
      <button
        v-for="item in navItems"
        :key="item.path"
        :class="['nav-btn', { active: isActive(item.path) }]"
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
      <span class="header-time">{{ timeStr() }}</span>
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
  letter-spacing: 8px;
  background: linear-gradient(90deg, #00d4ff, #0088ff);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}
.header-nav {
  display: flex;
}
.header-nav > * + * { margin-left: 6px; }
.nav-btn {
  background: transparent;
  border: 1px solid transparent;
  color: var(--text-secondary);
  padding: 8px 22px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-size: 16px;
  font-family: var(--font-body);
  transition: all var(--transition-fast);
  letter-spacing: 2px;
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
}
.header-right > * + * { margin-left: 18px; }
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
}
</style>
