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

function count(value) {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

const totalDevices = computed(() => b.value._totalDevicesValue)

const coreItems = computed(() => [
  { key: 'alarmPoints', label: '告警测点', value: b.value._alarmPointsValue },
  { key: 'alarmDevices', label: '告警设备', value: b.value._alarmDevicesValue },
  { key: 'offlineDevices', label: '离线设备', value: b.value._offlineDevicesValue },
  { key: 'alarmRooms', label: '告警机房', value: b.value._alarmRoomsValue },
])

const severities = computed(() => [
  { key: 'general', label: '一般', value: b.value._generalAlarmValue },
  { key: 'important', label: '重要', value: b.value._importantAlarmValue },
  { key: 'serious', label: '严重', value: b.value._seriousAlarmValue },
  { key: 'urgent', label: '紧急', value: b.value._urgentAlarmValue },
])
</script>

<template>
  <div :class="['event-card', { offline: !online }]">
    <div class="event-head">
      <span class="event-icon">事</span>
      <span class="event-title">{{ binding.label || '事件信息' }}</span>
      <span :class="['event-comm', online ? 'normal' : 'alarm']">{{ online ? '通讯正常' : '通讯告警' }}</span>
      <span class="event-total">
        设备总数
        <strong>{{ fmtVal(totalDevices, 0) }}</strong>
        台
      </span>
    </div>

    <div class="event-core">
      <div
        v-for="item in coreItems"
        :key="item.key"
        :class="['event-core-item', { active: count(item.value) > 0 }]"
      >
        <span class="event-label">{{ item.label }}</span>
        <span class="event-value">{{ fmtVal(item.value, 0) }}<em>个</em></span>
      </div>
    </div>

    <div class="event-severity">
      <div class="event-severity-title">告警等级</div>
      <div class="event-severity-grid">
        <div v-for="item in severities" :key="item.key" :class="['event-sev', item.key]">
          <span class="event-sev-dot"></span>
          <span class="event-sev-label">{{ item.label }}</span>
          <span class="event-sev-value">{{ fmtVal(item.value, 0) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.event-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: var(--bg-widget);
  min-width: 0;
}
.event-card.offline { opacity: 0.72; }
.event-head {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}
.event-icon {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-accent);
  background: rgba(0, 212, 255, 0.12);
}
.event-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
}
.event-comm {
  flex-shrink: 0;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
}
.event-comm.normal { color: var(--color-green); background: rgba(0, 230, 118, 0.12); }
.event-comm.alarm { color: var(--color-red); background: rgba(255, 61, 79, 0.16); }
.event-total {
  margin-left: auto;
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
}
.event-total strong {
  font-family: var(--font-digital);
  font-size: 17px;
  font-weight: 700;
  color: var(--text-accent);
}
.event-core {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}
.event-core-item {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 9px;
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.025);
  border: 1px solid rgba(0, 150, 255, 0.08);
  min-width: 0;
}
.event-core-item.active {
  border-color: rgba(255, 152, 0, 0.28);
  background: rgba(255, 152, 0, 0.05);
}
.event-label {
  font-size: 12px;
  color: var(--text-muted);
  white-space: nowrap;
}
.event-value {
  flex-shrink: 0;
  font-family: var(--font-digital);
  font-size: 17px;
  font-weight: 700;
  color: var(--text-accent);
  white-space: nowrap;
}
.event-value em {
  margin-left: 3px;
  font-size: 10px;
  font-style: normal;
  font-weight: 400;
  color: var(--text-muted);
}
.event-severity {
  padding-top: 8px;
  border-top: 1px solid rgba(0, 150, 255, 0.1);
}
.event-severity-title {
  margin-bottom: 6px;
  font-size: 12px;
  color: var(--text-muted);
}
.event-severity-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}
.event-sev {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 5px 4px;
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.025);
  font-size: 11px;
  white-space: nowrap;
  min-width: 0;
}
.event-sev-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  flex-shrink: 0;
}
.event-sev-label { color: var(--text-muted); }
.event-sev-value {
  font-family: var(--font-digital);
  font-size: 14px;
  font-weight: 700;
}
.event-sev.general .event-sev-dot { background: #f5c542; }
.event-sev.general .event-sev-value { color: #f5c542; }
.event-sev.important .event-sev-dot { background: #ff9800; }
.event-sev.important .event-sev-value { color: #ff9800; }
.event-sev.serious .event-sev-dot { background: #ff6b6b; }
.event-sev.serious .event-sev-value { color: #ff6b6b; }
.event-sev.urgent .event-sev-dot { background: #ff3d4f; }
.event-sev.urgent .event-sev-value { color: #ff3d4f; }
</style>
