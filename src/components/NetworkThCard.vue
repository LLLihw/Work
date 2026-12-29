<script setup>
import { computed } from 'vue'
import { fmtVal } from '../utils/format'
import StatusBadge from './StatusBadge.vue'

const props = defineProps({
  binding: { type: Object, required: true },
})

const b = computed(() => props.binding)
const state = computed(() => {
  const v = b.value._value
  if (v == null || v === '') return 'offline'
  return Number(v) > 0 ? 'normal' : 'alarm'
})
const stateText = computed(() => (state.value === 'alarm' ? '告警' : state.value === 'offline' ? '离线' : '正常'))
</script>

<template>
  <div :class="['net-th-card', `is-${state}`]">
    <div class="nth-head">
      <span class="nth-icon">温湿</span>
      <span class="nth-name">{{ binding.label }}</span>
      <StatusBadge :status="state" :text="stateText" size="small" />
    </div>
    <div class="nth-main">
      <div class="nth-item">
        <span class="nth-label">温度</span>
        <span class="nth-value">{{ fmtVal(binding._tempValue, 1, '°C') }}</span>
      </div>
      <div class="nth-item">
        <span class="nth-label">湿度</span>
        <span class="nth-value">{{ fmtVal(binding._humidityValue, 1, '%RH') }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.net-th-card {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 9px 10px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: var(--bg-widget);
  min-width: 0;
}
.net-th-card.is-normal { border-left: 3px solid var(--color-green); }
.net-th-card.is-alarm { border-left: 3px solid var(--color-red); border-color: rgba(255, 61, 79, 0.45); }
.net-th-card.is-offline { border-left: 3px solid var(--status-offline); opacity: 0.72; }
.nth-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.nth-icon {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 9px;
  font-weight: 700;
  color: var(--text-accent);
  background: rgba(0, 212, 255, 0.12);
}
.nth-name {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.nth-main {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  padding-top: 6px;
  border-top: 1px solid rgba(0, 150, 255, 0.1);
}
.nth-item {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.nth-label {
  font-size: 11px;
  color: var(--text-muted);
}
.nth-value {
  font-family: var(--font-digital);
  font-size: 17px;
  font-weight: 600;
  color: var(--text-accent);
  white-space: nowrap;
}
</style>
