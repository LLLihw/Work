<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { fmtVal } from '../utils/format'
import { useDisplaySettings } from '../composables/useDisplaySettings'
import StatusBadge from './StatusBadge.vue'

const props = defineProps({
  binding: { type: Object, required: true },
})

const router = useRouter()
const { visibleCodes } = useDisplaySettings()

const cfg = computed(() => props.binding.config || {})

// 操作员在「展示设置」里隐藏的子系统不显示卡片
const visible = computed(() => !cfg.value.code || visibleCodes.value.includes(cfg.value.code))

const alarmCount = computed(() => Number(props.binding._alarmCountValue) || 0)
const status = computed(() => {
  if (alarmCount.value > 1) return 'alarm'
  if (alarmCount.value > 0) return 'warning'
  return 'normal'
})
const statusText = computed(() => {
  if (alarmCount.value > 0) return `${alarmCount.value} 条告警`
  return '运行正常'
})

function open() {
  if (cfg.value.path) router.push(cfg.value.path)
}
</script>

<template>
  <div v-if="visible" class="subsystem-card" @click="open">
    <div class="sc-top">
      <span class="sc-icon">{{ cfg.icon || '楼' }}</span>
      <div class="sc-title-wrap">
        <div class="sc-name">{{ binding.label }}</div>
        <div class="sc-code">{{ cfg.code }}</div>
      </div>
      <StatusBadge :status="status" :text="statusText" size="small" />
    </div>
    <div class="sc-metrics">
      <div class="sc-metric">
        <span class="scm-label">{{ cfg.metricLabel }}</span>
        <span class="scm-value">
          {{ fmtVal(binding._metricValue, cfg.metricDecimals ?? 1) }}<small>{{ cfg.metricUnit }}</small>
        </span>
      </div>
      <div v-if="cfg.metric2Label" class="sc-metric">
        <span class="scm-label">{{ cfg.metric2Label }}</span>
        <span class="scm-value">
          {{ fmtVal(binding._metric2Value, cfg.metric2Decimals ?? 1) }}<small>{{ cfg.metric2Unit }}</small>
        </span>
      </div>
    </div>
    <div class="sc-ft">
      <span>进入子系统</span>
      <span class="sc-arrow">→</span>
    </div>
  </div>
</template>

<style scoped>
.subsystem-card {
  display: flex;
  flex-direction: column;
  padding: 16px;
  min-height: 160px;
  min-width: 0;
  cursor: pointer;
  background: var(--bg-widget);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  transition: all var(--transition-fast);
}
.subsystem-card:hover {
  border-color: var(--border-glow);
  box-shadow: var(--shadow-glow);
  transform: translateY(-2px);
}
.subsystem-card > * + * { margin-top: 14px; }
.sc-top {
  display: flex;
  align-items: flex-start;
  min-width: 0;
}
.sc-top > * + * { margin-left: 10px; }
.sc-icon {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--text-accent);
  background: rgba(0, 180, 255, 0.12);
  border: 1px solid rgba(0, 180, 255, 0.25);
  box-shadow: inset 0 0 12px rgba(0, 212, 255, 0.12);
}
.sc-title-wrap {
  flex: 1;
  min-width: 0;
}
.sc-name {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sc-code {
  margin-top: 3px;
  font-family: var(--font-digital);
  font-size: 12px;
  letter-spacing: 2px;
  color: var(--text-muted);
}
.sc-metrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  flex: 1;
}
.sc-metric {
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 10px;
  background: rgba(255, 255, 255, 0.02);
  border-radius: var(--radius-sm);
}
.scm-label {
  font-size: 13px;
  color: var(--text-muted);
}
.scm-value {
  margin-top: 4px;
  font-family: var(--font-digital);
  font-size: 24px;
  font-weight: 700;
  color: var(--text-accent);
  white-space: nowrap;
}
.scm-value small {
  margin-left: 3px;
  font-size: 12px;
  font-weight: normal;
  color: var(--text-muted);
}
.sc-ft {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  color: var(--text-muted);
  padding-top: 8px;
  border-top: 1px solid rgba(0, 150, 255, 0.1);
}
.sc-arrow {
  font-size: 18px;
  color: var(--text-accent);
  transition: transform var(--transition-fast);
}
.subsystem-card:hover .sc-arrow { transform: translateX(4px); }
</style>
