<script setup>
import { computed } from 'vue'
import { fmtVal } from '../utils/format'

const props = defineProps({
  binding: { type: Object, required: true },
})

const b = computed(() => props.binding)

const online = computed(() => {
  const v = b.value._value
  if (v == null || v === '') return false
  return Number(v) > 0
})
const commText = computed(() => (online.value ? '通讯正常' : '通讯告警'))

function numbers(values) {
  return values
    .map(v => (v == null || v === '' ? null : Number(v)))
    .filter(v => v != null && Number.isFinite(v))
}
function avg(values) {
  const nums = numbers(values)
  if (!nums.length) return undefined
  return nums.reduce((s, n) => s + n, 0) / nums.length
}
function sum(values) {
  const nums = numbers(values)
  if (!nums.length) return undefined
  return nums.reduce((s, n) => s + n, 0)
}

const summaryItems = computed(() => [
  { label: '输入电压', value: avg([b.value._inputAbVoltageValue, b.value._inputBcVoltageValue, b.value._inputCaVoltageValue]), decimals: 1, unit: 'V' },
  { label: '输出电压', value: avg([b.value._outputAbVoltageValue, b.value._outputBcVoltageValue, b.value._outputCaVoltageValue]), decimals: 1, unit: 'V' },
  { label: '输出总有功', value: sum([b.value._outputAActiveValue, b.value._outputBActiveValue, b.value._outputCActiveValue]), decimals: 2, unit: 'kW' },
  { label: '输出负载率', value: avg([b.value._outputALoadValue, b.value._outputBLoadValue, b.value._outputCLoadValue]), decimals: 1, unit: '%' },
  { label: '电池容量', value: b.value._batteryCapacityValue, decimals: 1, unit: '%' },
  { label: '后备时间', value: b.value._batteryBackupValue, decimals: 0, unit: 'min' },
  { label: '电池温度', value: b.value._batteryTempValue, decimals: 1, unit: '°C' },
  { label: '机内温度', value: b.value._envTempValue, decimals: 1, unit: '°C' },
])
</script>

<template>
  <div :class="['ups-card', { offline: !online }]">
    <div class="ups-head">
      <span class="ups-icon">UPS</span>
      <span class="ups-name">{{ binding.label }}</span>
      <span :class="['ups-comm', online ? 'normal' : 'alarm']">{{ commText }}</span>
    </div>

    <div class="ups-summary">
      <div v-for="item in summaryItems" :key="item.label" class="ups-summary-item">
        <span class="ups-summary-label">{{ item.label }}</span>
        <span class="ups-summary-value">{{ fmtVal(item.value, item.decimals, item.unit) }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ups-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: var(--bg-widget);
  min-width: 0;
}
.ups-card.offline { opacity: 0.72; }
.ups-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.ups-icon {
  width: 32px;
  height: 32px;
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
.ups-name {
  flex: 1;
  min-width: 0;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 1px;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ups-comm {
  flex-shrink: 0;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
}
.ups-comm.normal { color: var(--color-green); background: rgba(0, 230, 118, 0.12); }
.ups-comm.alarm { color: var(--color-red); background: rgba(255, 61, 79, 0.16); }
.ups-summary {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  padding: 6px 0;
  border-top: 1px solid rgba(0, 150, 255, 0.1);
  border-bottom: 1px solid rgba(0, 150, 255, 0.1);
}
.ups-summary-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 4px 7px;
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.025);
  min-width: 0;
}
.ups-summary-label {
  font-size: 12px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ups-summary-value {
  font-family: var(--font-digital);
  font-size: 15px;
  font-weight: 600;
  color: var(--text-accent);
  white-space: nowrap;
}
</style>
