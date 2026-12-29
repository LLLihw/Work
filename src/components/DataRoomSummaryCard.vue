<script setup>
import { computed } from 'vue'
import { fmtVal } from '../utils/format'

const props = defineProps({
  binding: { type: Object, required: true },
  allBindings: { type: Array, default: () => [] },
})

const sourceWidget = computed(() => props.binding?.config?.sourceWidget || 'network-th-card')

const sensors = computed(() => (props.allBindings || []).filter(b =>
  b &&
  b.widget === sourceWidget.value &&
  b.xid &&
  !String(b.xid).startsWith('_')
))

function hasData(val) {
  return val != null && val !== ''
}

const onlineCount = computed(() => sensors.value.filter(b => hasData(b._value)).length)

function average(key) {
  const values = sensors.value
    .filter(b => hasData(b._value) && hasData(b[key]))
    .map(b => Number(b[key]))
    .filter(Number.isFinite)
  if (!values.length) return null
  return values.reduce((sum, v) => sum + v, 0) / values.length
}

const avgTemp = computed(() => average('_tempValue'))
const avgHumidity = computed(() => average('_humidityValue'))
</script>

<template>
  <div class="dr-summary-card">
    <div class="dr-item" data-metric="deviceCount">
      <span class="dr-label">设备总数</span>
      <span class="dr-value">{{ sensors.length }}<small>台</small></span>
    </div>
    <div class="dr-item" data-metric="onlineCount">
      <span class="dr-label">在线数量</span>
      <span class="dr-value">{{ onlineCount }}<small>台</small></span>
    </div>
    <div class="dr-item" data-metric="avgTemp">
      <span class="dr-label">平均温度</span>
      <span class="dr-value">{{ fmtVal(avgTemp, 1, '°C') }}</span>
    </div>
    <div class="dr-item" data-metric="avgHumidity">
      <span class="dr-label">平均湿度</span>
      <span class="dr-value">{{ fmtVal(avgHumidity, 1, '%RH') }}</span>
    </div>
  </div>
</template>

<style scoped>
.dr-summary-card {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  align-content: start;
  height: 100%;
  min-height: 0;
}
.dr-item {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 6px;
  padding: 12px 10px;
  min-width: 0;
  background: var(--bg-widget);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
}
.dr-label {
  font-size: 12px;
  color: var(--text-muted);
}
.dr-value {
  font-family: var(--font-digital);
  font-size: 20px;
  font-weight: 600;
  color: var(--text-accent);
  white-space: nowrap;
}
.dr-value small {
  margin-left: 3px;
  font-size: 11px;
  font-weight: normal;
  color: var(--text-muted);
}
</style>
