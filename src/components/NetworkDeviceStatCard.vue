<script setup>
import { computed } from 'vue'
import { fmtVal } from '../utils/format'

const props = defineProps({
  binding: { type: Object, required: true },
})

const cfg = computed(() => props.binding.config || {})
const unit = computed(() => cfg.value.unit || '')

function toNumber(value) {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

/** 设备个数 = 在线个数 + 离线个数 */
const deviceCount = computed(() => {
  const online = toNumber(props.binding._onlineCountValue)
  const offline = toNumber(props.binding._offlineCountValue)
  if (online == null && offline == null) return null
  return (online || 0) + (offline || 0)
})

const displayValue = computed(() => (
  deviceCount.value == null ? '--' : fmtVal(deviceCount.value, 0)
))
</script>

<template>
  <div class="nds-card" :title="`${binding.label || ''} 设备个数 = 在线个数 + 离线个数`">
    <span class="nds-icon">数</span>
    <span class="nds-name">{{ binding.label }}</span>
    <span :class="['nds-count', { 'is-empty': deviceCount == null }]">{{ displayValue }}</span>
    <span v-if="unit" class="nds-unit">{{ unit }}</span>
  </div>
</template>

<style scoped>
.nds-card {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: var(--bg-widget);
}
.nds-icon {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 10px;
  font-weight: 700;
  color: var(--text-accent);
  background: rgba(0, 212, 255, 0.12);
}
.nds-name {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.nds-count {
  flex-shrink: 0;
  font-family: var(--font-digital);
  font-size: 20px;
  font-weight: 600;
  line-height: 1;
  color: var(--text-accent);
  white-space: nowrap;
}
.nds-count.is-empty {
  color: var(--text-muted);
}
.nds-unit {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--text-muted);
}
</style>
