<script setup>
import { computed } from 'vue'
import { fmtVal } from '../utils/format'
import StatusBadge from './StatusBadge.vue'

const props = defineProps({
  binding: { type: Object, required: true },
})

const b = computed(() => props.binding)
const running = computed(() => Number(b.value._value) > 0)
const alarm = computed(() => Number(b.value._alarmValue) > 0)

const metrics = computed(() => [
  { label: '设定温度', value: b.value._setTempValue, decimals: 1, unit: '°C' },
  { label: '回风温度', value: b.value._returnTempValue, decimals: 1, unit: '°C' },
  { label: '送风温度', value: b.value._supplyTempValue, decimals: 1, unit: '°C' },
  { label: '回风湿度', value: b.value._humidityValue, decimals: 1, unit: '%RH' },
])
</script>

<template>
  <div :class="['net-ac-card', running ? 'is-on' : 'is-off', { 'has-alarm': alarm }]">
    <div class="nac-head">
      <span class="nac-icon">空</span>
      <span class="nac-name">{{ binding.label }}</span>
      <span class="nac-tags">
        <StatusBadge :status="alarm ? 'alarm' : 'normal'" :text="alarm ? '告警' : '正常'" size="small" />
        <StatusBadge :status="running ? 'running' : 'offline'" :text="running ? '运行' : '停机'" size="small" />
      </span>
    </div>
    <div class="nac-grid">
      <div v-for="item in metrics" :key="item.label" class="nac-item">
        <span class="nac-label">{{ item.label }}</span>
        <span class="nac-value">{{ fmtVal(item.value, item.decimals, item.unit) }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.net-ac-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: var(--bg-widget);
  min-width: 0;
}
.net-ac-card.is-on { border-left: 3px solid var(--color-green); }
.net-ac-card.is-off { border-left: 3px solid var(--status-offline); opacity: 0.72; }
.net-ac-card.has-alarm { border-color: rgba(255, 61, 79, 0.45); }
.nac-head {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.nac-icon {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 13px;
  font-weight: 700;
  color: var(--text-accent);
  background: rgba(0, 212, 255, 0.12);
}
.nac-name {
  flex: 1;
  min-width: 0;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 1px;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.nac-tags {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.nac-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  padding-top: 6px;
  border-top: 1px solid rgba(0, 150, 255, 0.1);
}
.nac-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  padding: 4px 6px;
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.025);
}
.nac-label {
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.nac-value {
  font-family: var(--font-digital);
  font-size: 15px;
  font-weight: 600;
  color: var(--text-accent);
  white-space: nowrap;
}
@media (max-width: 1500px) {
  .nac-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
</style>
