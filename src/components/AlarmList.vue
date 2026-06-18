<script setup>
import StatusBadge from './StatusBadge.vue'

function fmtAlarmTime(t) {
  if (!t) return ''
  // ISO 格式: 2026-06-18T10:30:00 → 2026-06-18 10:30:00
  if (typeof t === 'string' && t.length >= 19) return t.slice(0, 10) + ' ' + t.slice(11, 19)
  // Unix 时间戳（秒）
  if (typeof t === 'number' && t > 1000000000) {
    const d = new Date(t * 1000)
    return d.toLocaleString('zh-CN', { hour12: false })
  }
  // Unix 时间戳（毫秒）
  if (typeof t === 'number' && t > 100000) {
    const d = new Date(t)
    return d.toLocaleString('zh-CN', { hour12: false })
  }
  return String(t)
}

defineProps({
  alarms: {
    type: Array,
    default: () => []
    // { time, severity, source, message, value, threshold }
  },
  maxItems: {
    type: Number,
    default: 8
  },
  compact: {
    type: Boolean,
    default: false
  }
})
</script>

<template>
  <div class="alarm-list">
    <div
      v-for="(alarm, idx) in alarms.slice(0, maxItems)"
      :key="alarm.id || idx"
      :class="['alarm-item', `severity-${alarm.severity}`]"
    >
      <StatusBadge :status="alarm.severity" :showText="false" size="small" />
      <div class="alarm-info">
        <div class="alarm-msg" :title="alarm.message">{{ alarm.message }}</div>
        <div class="alarm-meta">
          <span class="alarm-source">{{ alarm.source }}</span>
          <span class="alarm-time">{{ fmtAlarmTime(alarm.time) }}</span>
        </div>
      </div>
      <div class="alarm-value" v-if="alarm.value && !compact">
        <span class="val">{{ alarm.value }}</span>
        <span class="threshold" v-if="alarm.threshold">/ {{ alarm.threshold }}</span>
      </div>
    </div>
    <div v-if="!alarms || alarms.length === 0" class="alarm-empty">
      当前无告警
    </div>
  </div>
</template>

<style scoped>
.alarm-list {
  display: flex;
  flex-direction: column;
  max-height: 100%;
  overflow-y: auto;
}
.alarm-list > * + * { margin-top: 4px; }
.alarm-item {
  display: flex;
  align-items: flex-start;
  padding: 8px 10px;
  background: rgba(255, 255, 255, 0.02);
  border-radius: var(--radius-sm);
  border-left: 3px solid transparent;
  transition: background var(--transition-fast);
}
.alarm-item > * + * { margin-left: 8px; }
.alarm-item:hover {
  background: rgba(255, 255, 255, 0.05);
}
.severity-critical { border-left-color: var(--color-red); }
.severity-major { border-left-color: var(--color-orange); }
.severity-minor { border-left-color: var(--color-yellow); }
.severity-warning { border-left-color: var(--color-yellow); }
.alarm-info {
  flex: 1;
  min-width: 0;
}
.alarm-msg {
  font-size: 15px;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.alarm-meta {
  display: flex;
  margin-top: 3px;
  font-size: 13px;
}
.alarm-meta > * + * { margin-left: 14px; }
.alarm-source { color: var(--text-muted); }
.alarm-time {
  color: var(--text-muted);
  font-family: var(--font-digital);
}
.alarm-value {
  font-family: var(--font-digital);
  font-size: 15px;
  text-align: right;
  flex-shrink: 0;
}
.alarm-value .val {
  color: var(--text-accent);
}
.alarm-value .threshold {
  color: var(--text-muted);
  font-size: 12px;
}
.alarm-empty {
  text-align: center;
  color: var(--text-muted);
  padding: 20px;
  font-size: 15px;
}
</style>
