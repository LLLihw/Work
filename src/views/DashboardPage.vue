<script setup>
import { computed } from 'vue'
import { usePageData } from '../composables/usePageData'
import DashboardSection from '../components/DashboardSection.vue'
import StatusBadge from '../components/StatusBadge.vue'

const props = defineProps({
  pageCode: { type: String, required: true },
})

const { zones, page, loading, error, alarmData, refresh } = usePageData(computed(() => props.pageCode))

const zoneOrder = ['left', 'center', 'right']

const systemStatus = computed(() => {
  const list = alarmData.value || []
  if (!list.length) return 'normal'
  if (list.some(a => a.severity === 'critical')) return 'alarm'
  return 'warning'
})
const statusLabel = computed(() => ({
  normal: '运行正常',
  warning: '存在告警',
  alarm: '严重告警',
}[systemStatus.value]))

const columns = computed(() => page.value?.columns || '340px 1fr 360px')

// 支持将子区块合并渲染到父区块面板中（如温湿度/氢气传感器合并到机房环境安全）
const mergedChildren = computed(() => {
  const map = {}
  for (const zone of zoneOrder) {
    for (const section of zones.value[zone] || []) {
      if (!section.mergedInto) continue
      if (!map[section.mergedInto]) map[section.mergedInto] = []
      map[section.mergedInto].push(section)
    }
  }
  return map
})

const visibleBindings = section => (section?.bindings || []).filter(b => b && !b._hidden)

// 没有设备/没有可见绑点的区块整体隐藏（如未配置空调设备时隐藏“空调设备”模块）
const hasSectionContent = section => {
  if (section?.layout === 'planned') return true
  if (visibleBindings(section).length > 0) return true
  return (mergedChildren.value[section.code] || []).some(sub => visibleBindings(sub).length > 0)
}

const visibleZones = computed(() => {
  const out = {}
  for (const zone of zoneOrder) {
    out[zone] = (zones.value[zone] || []).filter(section => !section.mergedInto && hasSectionContent(section))
  }
  return out
})

// 页面所有可见绑定（含 merged 子区块），用于跨区块汇总类组件（如数据机房环境概览）
const allVisibleBindings = computed(() => {
  const list = []
  for (const zone of zoneOrder) {
    for (const section of visibleZones.value[zone] || []) {
      list.push(...visibleBindings(section))
      for (const sub of mergedChildren.value[section.code] || []) {
        list.push(...visibleBindings(sub))
      }
    }
  }
  return list
})
</script>

<template>
  <div class="page-container dash-page">
    <div v-if="loading" class="loading-overlay">
      <div class="loading-spinner"></div>
      <span>数据加载中...</span>
    </div>

    <div v-else-if="error" class="page-error">
      <span class="page-error-title">页面配置加载失败</span>
      <span class="page-error-msg">{{ error }}</span>
    </div>

    <template v-else-if="page">
      <div class="status-bar">
        <span class="dash-title">{{ page.name }}</span>
        <StatusBadge :status="systemStatus" size="large" :text="statusLabel" />
        <div class="quick-stats">
          <div class="qs-item">
            <span class="qs-label">实时告警</span>
            <span :class="['qs-value', alarmData.length ? 'status-alarm' : 'status-normal']">{{ alarmData.length }}</span>
          </div>
        </div>
      </div>

      <div class="page-grid dash-grid" :style="{ gridTemplateColumns: columns }">
        <div v-for="zone in zoneOrder" :key="zone" class="dash-col">
          <DashboardSection
            v-for="section in visibleZones[zone]"
            :key="section.code"
            :section="section"
            :merged-sections="mergedChildren[section.code] || []"
            :alarm-data="alarmData"
            :all-bindings="allVisibleBindings"
            @refresh="refresh"
          />
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.dash-page {
  position: relative;
}
.dash-grid {
  flex: 1;
  min-height: 0;
}
.dash-col {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
  scrollbar-gutter: stable;
}
.dash-col > * + * { margin-top: 8px; }

.status-bar {
  display: flex;
  align-items: center;
  padding: 8px 16px;
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  flex-shrink: 0;
}
.status-bar > * + * { margin-left: 16px; }
.dash-title {
  font-size: 22px;
  font-weight: 600;
  color: var(--text-primary);
  letter-spacing: 4px;
}
.quick-stats {
  display: flex;
  margin-left: auto;
}
.quick-stats > * + * { margin-left: 16px; }
.qs-item {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.qs-item > * + * { margin-top: 2px; }
.qs-label {
  font-size: 13px;
  color: var(--text-muted);
}
.qs-value {
  font-family: var(--font-digital);
  font-size: 22px;
  font-weight: 700;
  color: var(--text-accent);
}

.page-error {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
}
.page-error > * + * { margin-top: 10px; }
.page-error-title {
  font-size: 18px;
  color: var(--color-red);
}
.page-error-msg {
  font-family: var(--font-digital);
  font-size: 14px;
  color: var(--text-muted);
}

.loading-overlay {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 100;
  background: rgba(8, 13, 24, 0.8);
  color: var(--text-secondary);
}
.loading-overlay > * + * { margin-top: 12px; }
.loading-spinner {
  width: 40px;
  height: 40px;
  border: 3px solid rgba(0, 180, 255, 0.2);
  border-top-color: var(--color-cyan);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>
