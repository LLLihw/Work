<script setup>
import StatusBadge from './StatusBadge.vue'

defineProps({
  sensor: {
    type: Object,
    required: true
    // { id, name, temperature, humidity, status, value }
  },
  showTemp: { type: Boolean, default: true },
  showHumidity: { type: Boolean, default: false },
  showValue: { type: Boolean, default: false }
})
</script>

<template>
  <div :class="['sensor-row', `status-${sensor.status || 'normal'}`]">
    <StatusBadge :status="sensor.status || 'normal'" :showText="false" size="small" />
    <span class="sensor-name">{{ sensor.name }}</span>
    <div class="sensor-values">
      <span v-if="showTemp && sensor.temperature !== undefined" class="sensor-temp">
        {{ $fmtVal(sensor.temperature, 2, '°C') }}
      </span>
      <span v-if="showHumidity && sensor.humidity !== undefined" class="sensor-humi">
        {{ $fmtVal(sensor.humidity, 2, '%RH') }}
      </span>
      <span v-if="showValue && sensor.value !== undefined" class="sensor-val">
        {{ sensor.value }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.sensor-row {
  display: flex;
  align-items: center;
  padding: 6px 8px;
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.015);
  border-left: 3px solid transparent;
  transition: background var(--transition-fast);
}
.sensor-row > * + * { margin-left: 8px; }
.sensor-row:hover {
  background: rgba(255, 255, 255, 0.04);
}
.sensor-row.status-warning {
  border-left-color: var(--color-yellow);
}
.sensor-row.status-alarm {
  border-left-color: var(--color-red);
}
.sensor-row.status-normal {
  border-left-color: var(--color-green);
}
.sensor-name {
  flex: 1;
  font-size: 14px;
  color: var(--text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sensor-values {
  display: flex;
  flex-shrink: 0;
}
.sensor-values > * + * { margin-left: 12px; }
.sensor-temp {
  font-family: var(--font-digital);
  font-size: 16px;
  color: var(--text-accent);
  font-weight: 600;
}
.sensor-humi {
  font-family: var(--font-digital);
  font-size: 15px;
  color: #5dade2;
}
.sensor-val {
  font-size: 14px;
  color: var(--text-primary);
}
.sensor-row.status-normal .sensor-val { color: var(--color-green); font-weight: 600; }
.sensor-row.status-alarm .sensor-val { color: var(--color-red); font-weight: 600; }
</style>
