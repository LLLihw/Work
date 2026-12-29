<script setup>
import { computed } from 'vue'
import { fmtVal } from '../utils/format'
import StatusBadge from './StatusBadge.vue'

const props = defineProps({
  binding: { type: Object, required: true },
})

const running = computed(() => Number(props.binding._value) > 0)
const burner = computed(() => Number(props.binding._burnerValue) > 0)
const alarm = computed(() => Number(props.binding._alarmValue) > 0)
const level = computed(() => Math.min(100, Math.max(0, Number(props.binding._waterLevelValue) || 0)))
</script>

<template>
  <div :class="['boiler-card', running ? 'is-on' : 'is-off', { 'has-alarm': alarm }]">
    <div class="dc-hd">
      <span class="dc-icon">炉</span>
      <span class="dc-name">{{ binding.label }}</span>
      <span class="dc-tags">
        <StatusBadge :status="alarm ? 'alarm' : 'normal'" :text="alarm ? '告警' : '正常'" size="small" />
        <StatusBadge :status="running ? 'running' : 'offline'" :text="running ? '运行' : '停机'" size="small" />
      </span>
    </div>
    <div class="dc-grid">
      <div class="dc-item">
        <span class="dc-label">蒸汽压力</span>
        <span class="dc-value">{{ fmtVal(binding._pressureValue, 2, ' MPa') }}</span>
      </div>
      <div class="dc-item">
        <span class="dc-label">蒸汽温度</span>
        <span class="dc-value">{{ fmtVal(binding._tempValue, 1, '°C') }}</span>
      </div>
      <div class="dc-item">
        <span class="dc-label">燃气流量</span>
        <span class="dc-value">{{ fmtVal(binding._gasFlowValue, 1, ' Nm³/h') }}</span>
      </div>
      <div class="dc-item">
        <span class="dc-label">燃烧器</span>
        <span :class="['dc-value', burner ? 'status-normal' : 'status-offline']">{{ burner ? '运行' : '停止' }}</span>
      </div>
    </div>
    <div class="dc-level">
      <div class="dc-level-hd">
        <span>汽包水位</span>
        <span class="dc-level-val">{{ fmtVal(binding._waterLevelValue, 0, '%') }}</span>
      </div>
      <div class="dc-level-bar">
        <div class="dc-level-fill" :style="{ width: level + '%' }"></div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.boiler-card {
  background: var(--bg-widget);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  min-width: 0;
  transition: all var(--transition-fast);
}
.boiler-card:hover {
  border-color: var(--border-glow);
  box-shadow: var(--shadow-glow);
}
.boiler-card > * + * { margin-top: 10px; }
.boiler-card.is-on { border-left: 3px solid var(--color-orange); }
.boiler-card.is-off { border-left: 3px solid #666; opacity: 0.7; }
.boiler-card.has-alarm { border-color: rgba(255, 61, 79, 0.5); }
.dc-hd {
  display: flex;
  align-items: center;
  min-width: 0;
}
.dc-hd > * + * { margin-left: 8px; }
.dc-icon {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 14px;
  font-weight: 600;
  color: #ffb74d;
  background: rgba(255, 152, 0, 0.15);
}
.dc-name {
  flex: 1;
  min-width: 0;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 1px;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dc-tags { display: flex; flex-shrink: 0; }
.dc-tags > * + * { margin-left: 6px; }
.dc-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}
.dc-item {
  display: flex;
  flex-direction: column;
  padding: 6px 8px;
  background: rgba(255, 255, 255, 0.02);
  border-radius: var(--radius-sm);
}
.dc-label {
  font-size: 12px;
  color: var(--text-muted);
}
.dc-value {
  margin-top: 2px;
  font-family: var(--font-digital);
  font-size: 17px;
  font-weight: 600;
  color: var(--text-accent);
}
.dc-level {
  padding-top: 8px;
  border-top: 1px solid rgba(0, 150, 255, 0.1);
}
.dc-level-hd {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  color: var(--text-muted);
  margin-bottom: 6px;
}
.dc-level-val {
  font-family: var(--font-digital);
  font-size: 15px;
  font-weight: 600;
  color: var(--text-accent);
}
.dc-level-bar {
  height: 10px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 5px;
  overflow: hidden;
}
.dc-level-fill {
  height: 100%;
  border-radius: 5px;
  background: linear-gradient(90deg, #ff9800, #ffc107);
  transition: width 0.6s ease;
}
</style>
