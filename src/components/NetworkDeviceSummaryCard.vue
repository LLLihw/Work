<script setup>
import { computed } from 'vue'
import { fmtVal } from '../utils/format'

const props = defineProps({
  binding: { type: Object, required: true },
  sectionBindings: { type: Array, default: () => [] },
})

function toNumber(value) {
  if (value === null || value === undefined || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

/** 每种设备类型的设备个数 = 在线个数 + 离线个数 */
const typeStats = computed(() => (
  (props.sectionBindings || [])
    .filter(b => b && b.widget === 'network-device-stat-card')
    .map(b => {
      const online = toNumber(b._onlineCountValue)
      const offline = toNumber(b._offlineCountValue)
      const alarm = toNumber(b._alarmTotalValue)
      const deviceCount = online == null && offline == null
        ? null
        : (online || 0) + (offline || 0)
      return { online, offline, alarm, deviceCount }
    })
))

function sumAvailable(list) {
  const nums = list.filter(v => v != null)
  if (!nums.length) return null
  return nums.reduce((a, b) => a + b, 0)
}

/** 设备总数 = 各类型设备个数之和；在线/离线/告警取所有类型汇总 */
const total = computed(() => {
  const stats = typeStats.value
  return {
    devices: sumAvailable(stats.map(s => s.deviceCount)),
    online: sumAvailable(stats.map(s => s.online)),
    offline: sumAvailable(stats.map(s => s.offline)),
    alarm: sumAvailable(stats.map(s => s.alarm)),
  }
})

function displayValue(value) {
  return value == null ? '--' : fmtVal(value, 0)
}
</script>

<template>
  <div class="nds-summary" :title="binding.label || '设备总数统计'">
    <div class="nds-summary-top">
      <span class="nds-summary-label">设备总数</span>
      <span class="nds-summary-value">{{ displayValue(total.devices) }}</span>
    </div>
    <div class="nds-summary-items">
      <div class="nds-summary-item online" data-stat="online">
        <span class="nds-summary-item-label">在线总数</span>
        <span class="nds-summary-item-value">{{ displayValue(total.online) }}</span>
      </div>
      <div class="nds-summary-item offline" data-stat="offline">
        <span class="nds-summary-item-label">离线总数</span>
        <span class="nds-summary-item-value">{{ displayValue(total.offline) }}</span>
      </div>
      <div class="nds-summary-item alarm" data-stat="alarm">
        <span class="nds-summary-item-label">告警总数</span>
        <span class="nds-summary-item-value">{{ displayValue(total.alarm) }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.nds-summary {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid rgba(0, 212, 255, 0.22);
  border-radius: var(--radius-md);
  background: linear-gradient(180deg, rgba(0, 212, 255, 0.08), rgba(0, 212, 255, 0.02));
}
.nds-summary-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.nds-summary-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
}
.nds-summary-value {
  font-family: var(--font-digital);
  font-size: 28px;
  font-weight: 700;
  line-height: 1;
  color: var(--text-accent);
}
.nds-summary-items {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}
.nds-summary-item {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 5px;
  min-width: 0;
  padding: 5px 2px;
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.03);
}
.nds-summary-item-label {
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
}
.nds-summary-item-value {
  font-family: var(--font-digital);
  font-size: 17px;
  font-weight: 600;
  line-height: 1.15;
  white-space: nowrap;
}
.nds-summary-item.online .nds-summary-item-value { color: var(--color-green); }
.nds-summary-item.offline .nds-summary-item-value { color: var(--text-muted); }
.nds-summary-item.alarm .nds-summary-item-value { color: var(--color-red); }
</style>
