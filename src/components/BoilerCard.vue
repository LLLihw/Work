<script setup>
import { computed } from 'vue'
import { fmtVal } from '../utils/format'
import StatusBadge from './StatusBadge.vue'

const props = defineProps({
  binding: { type: Object, required: true },
})

const offline = computed(() => props.binding._value == null || props.binding._status === 'offline')
const running = computed(() => Number(props.binding._value) > 0)
const burner = computed(() => Number(props.binding._burnerValue) > 0)
const alarm = computed(() => Number(props.binding._alarmValue) > 0)
// 给水泵频率反馈为 0~50Hz 模拟量，按 50Hz 换算进度条
const pumpLevel = computed(() => {
  const freq = Number(props.binding._pumpFreqValue) || 0
  return Math.min(100, Math.max(0, (freq / 50) * 100))
})
</script>

<template>
  <div :class="['boiler-card', running ? 'is-on' : (offline ? 'is-off' : 'is-stopped'), { 'has-alarm': alarm }]">
    <div class="dc-hd">
      <span class="dc-icon">炉</span>
      <span class="dc-name">{{ binding.label }}</span>
      <span class="dc-tags">
        <StatusBadge :status="alarm ? 'alarm' : 'normal'" :text="alarm ? '告警' : '正常'" size="small" />
        <StatusBadge :status="running ? 'running' : 'offline'" :text="running ? '运行' : (offline ? '离线' : '停机')" size="small" />
      </span>
    </div>
    <div class="dc-grid">
      <div class="dc-item">
        <span class="dc-label">蒸汽压力</span>
        <span class="dc-value">{{ fmtVal(binding._pressureValue, 2, ' MPa') }}</span>
      </div>
      <div class="dc-item">
        <span class="dc-label">排烟温度</span>
        <span class="dc-value">{{ fmtVal(binding._flueTempValue, 1, '°C') }}</span>
      </div>
      <div class="dc-item">
        <span class="dc-label">冷凝器排烟温度</span>
        <span class="dc-value">{{ fmtVal(binding._condenserTempValue, 1, '°C') }}</span>
      </div>
      <div class="dc-item">
        <span class="dc-label">燃烧器</span>
        <span :class="['dc-value', burner ? 'status-normal' : 'status-offline']">{{ burner ? '运行' : '停止' }}</span>
      </div>
    </div>
    <div class="dc-level" title="给水泵频率（反馈 / 给定）">
      <div class="dc-level-hd">
        <span>给水泵频率</span>
        <span class="dc-level-val">{{ fmtVal(binding._pumpFreqValue, 1, ' Hz') }} / {{ fmtVal(binding._pumpSetFreqValue, 1, ' Hz') }}</span>
      </div>
      <div class="dc-level-bar">
        <div class="dc-level-fill" :style="{ width: pumpLevel + '%' }"></div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.boiler-card {
  background: var(--bg-widget);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  min-width: 0;
  transition: all var(--transition-fast);
}
.boiler-card:hover {
  border-color: var(--border-glow);
  box-shadow: var(--shadow-glow);
}
.boiler-card > * + * { margin-top: 10px; }
.boiler-card.is-on { border-left: 3px solid var(--color-orange); }
.boiler-card.is-stopped { border-left: 3px solid #8a94a6; }
.boiler-card.is-off { border-left: 3px solid #666; opacity: 0.7; }
.boiler-card.has-alarm { border-color: rgba(255, 61, 79, 0.5); }
.dc-hd {
  display: flex;
  align-items: center;
  min-width: 0;
}
.dc-hd > * + * { margin-left: 8px; }
.dc-icon {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 14px;
  font-weight: 600;
  color: #ffb74d;
  background: rgba(255, 152, 0, 0.15);
}
.dc-name {
  flex: 1;
  min-width: 0;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 1px;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dc-tags { display: flex; flex-shrink: 0; }
.dc-tags > * + * { margin-left: 6px; }
.dc-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}
.dc-item {
  display: flex;
  flex-direction: column;
  padding: 6px 8px;
  background: rgba(255, 255, 255, 0.02);
  border-radius: var(--radius-sm);
}
.dc-label {
  font-size: 12px;
  color: var(--text-muted);
}
.dc-value {
  margin-top: 2px;
  font-family: var(--font-digital);
  font-size: 17px;
  font-weight: 600;
  color: var(--text-accent);
}
.dc-level {
  padding-top: 8px;
  border-top: 1px solid rgba(0, 150, 255, 0.1);
}
.dc-level-hd {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  color: var(--text-muted);
  margin-bottom: 6px;
}
.dc-level-val {
  font-family: var(--font-digital);
  font-size: 15px;
  font-weight: 600;
  color: var(--text-accent);
}
.dc-level-bar {
  height: 10px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 5px;
  overflow: hidden;
}
.dc-level-fill {
  height: 100%;
  border-radius: 5px;
  background: linear-gradient(90deg, #ff9800, #ffc107);
  transition: width 0.6s ease;
}
</style>
