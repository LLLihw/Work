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
  <div :class="['net-h2-card', `is-${state}`]">
    <div class="nh2-head">
      <span class="nh2-icon">氢</span>
      <span class="nh2-name">{{ binding.label }}</span>
      <StatusBadge :status="state" :text="stateText" size="small" />
    </div>
    <div class="nh2-main">
      <span class="nh2-label">氢气浓度</span>
      <span class="nh2-value">{{ fmtVal(binding._h2Value, 0, 'ppm') }}</span>
    </div>
  </div>
</template>

<style scoped>
.net-h2-card {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 9px 10px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: var(--bg-widget);
  min-width: 0;
}
.net-h2-card.is-normal { border-left: 3px solid var(--color-green); }
.net-h2-card.is-alarm { border-left: 3px solid var(--color-red); border-color: rgba(255, 61, 79, 0.45); }
.net-h2-card.is-offline { border-left: 3px solid var(--status-offline); opacity: 0.72; }
.nh2-head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.nh2-icon {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 700;
  color: var(--text-accent);
  background: rgba(0, 212, 255, 0.12);
}
.nh2-name {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.nh2-main {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding-top: 6px;
  border-top: 1px solid rgba(0, 150, 255, 0.1);
}
.nh2-label {
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
}
.nh2-value {
  font-family: var(--font-digital);
  font-size: 19px;
  font-weight: 600;
  color: var(--text-accent);
  white-space: nowrap;
}
</style>
