<script setup>
import { computed } from 'vue'
import { fmtVal } from '../utils/format'

const props = defineProps({
  binding: { type: Object, required: true },
})

const b = computed(() => props.binding)
const pad = n => String(n == null ? '' : n).padStart(2, '0')
const weekdayNames = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日']

const online = computed(() => {
  const v = b.value._value
  if (v == null || v === '') return false
  return Number(v) > 0
})

const dateText = computed(() => {
  const { _yearValue: y, _monthValue: m, _dayValue: d } = b.value
  if (y == null || m == null || d == null) return '--'
  return `${y}-${pad(m)}-${pad(d)}`
})

const timeText = computed(() => {
  const { _hourValue: h, _minuteValue: mi, _secondValue: s } = b.value
  if (h == null || mi == null || s == null) return '--'
  return `${pad(h)}:${pad(mi)}:${pad(s)}`
})

const weekdayText = computed(() => {
  const raw = b.value._weekdayValue
  if (raw == null || raw === '') return '--'
  const idx = Number(raw)
  // 兼容 1=星期一 ~ 7=星期日，以及 0=星期日 ~ 6=星期一
  if (Number.isFinite(idx)) {
    if (idx >= 1 && idx <= 7) return weekdayNames[idx - 1]
    if (idx === 0) return weekdayNames[6]
  }
  return String(raw)
})

const items = computed(() => [
  { label: '成功短信', value: b.value._smsSentValue, decimals: 0, unit: '条' },
  { label: '成功网络告警', value: b.value._networkAlarmSentValue, decimals: 0, unit: '条' },
  { label: '短信网关数量', value: b.value._smsGatewayCountValue, decimals: 0, unit: '个' },
  { label: '成功邮件', value: b.value._emailSentValue, decimals: 0, unit: '封' },
  { label: 'SIM 卡余额', value: b.value._simBalanceValue, decimals: 2, unit: '元' },
  { label: '信号强度', value: b.value._signalStrengthValue, decimals: 0, unit: '%' },
])
</script>

<template>
  <div class="platform-card">
    <div class="platform-head">
      <span class="platform-icon">时</span>
      <span class="platform-title">{{ binding.label || '系统信息' }}</span>
      <span :class="['platform-comm', online ? 'normal' : 'alarm']">{{ online ? '通讯正常' : '通讯告警' }}</span>
      <span class="platform-week">{{ weekdayText }}</span>
    </div>
    <div class="platform-clock">{{ dateText }} {{ timeText }}</div>
    <div class="platform-grid">
      <div v-for="item in items" :key="item.label" class="platform-item">
        <span class="platform-label">{{ item.label }}</span>
        <span class="platform-value">{{ fmtVal(item.value, item.decimals, item.unit) }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.platform-card {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 12px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: var(--bg-widget);
  min-width: 0;
}
.platform-head {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}
.platform-icon {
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
.platform-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
}
.platform-comm {
  flex-shrink: 0;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
}
.platform-comm.normal { color: var(--color-green); background: rgba(0, 230, 118, 0.12); }
.platform-comm.alarm { color: var(--color-red); background: rgba(255, 61, 79, 0.16); }
.platform-week {
  margin-left: auto;
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
}
.platform-clock {
  font-family: var(--font-digital);
  font-size: 19px;
  font-weight: 600;
  color: var(--text-accent);
  white-space: nowrap;
  letter-spacing: 1px;
  padding-bottom: 8px;
  border-bottom: 1px solid rgba(0, 150, 255, 0.12);
}
.platform-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}
.platform-item {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 6px;
  padding: 6px 8px;
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.025);
  min-width: 0;
}
.platform-label {
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.platform-value {
  flex-shrink: 0;
  font-family: var(--font-digital);
  font-size: 14px;
  font-weight: 600;
  color: var(--text-accent);
  white-space: nowrap;
}
</style>
