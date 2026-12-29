<script setup>
import { computed } from 'vue'
import { fmtVal } from '../utils/format'
import StatusBadge from './StatusBadge.vue'

const props = defineProps({
  binding: { type: Object, required: true },
})

const on = computed(() => Number(props.binding._value) > 0)
const fault = computed(() => Number(props.binding._faultValue) > 0)
const brightness = computed(() => Math.min(100, Math.max(0, Number(props.binding._brightnessValue) || 0)))
const mode = computed(() => (props.binding.config && props.binding.config.mode) || '')
</script>

<template>
  <div :class="['lighting-card', on ? 'is-on' : 'is-off', { 'has-fault': fault }]">
    <div class="lc-hd">
      <span class="lc-icon">灯</span>
      <span class="lc-name">{{ binding.label }}</span>
      <span class="lc-tags">
        <span v-if="mode" class="mode-tag">{{ mode }}</span>
        <StatusBadge
          :status="fault ? 'alarm' : (on ? 'normal' : 'offline')"
          :text="fault ? '故障' : (on ? '开启' : '关闭')"
          size="small"
        />
      </span>
    </div>
    <div class="lc-bright">
      <div class="lc-bright-hd">
        <span>亮度</span>
        <span class="lc-bright-val">{{ fmtVal(brightness, 0, '%') }}</span>
      </div>
      <div class="lc-bright-bar">
        <div class="lc-bright-fill" :style="{ width: brightness + '%' }"></div>
      </div>
    </div>
    <div class="lc-stats">
      <div class="lc-stat">
        <span class="lc-label">当前功率</span>
        <span class="lc-value">{{ fmtVal(binding._powerValue, 2, ' kW') }}</span>
      </div>
      <div class="lc-stat">
        <span class="lc-label">今日能耗</span>
        <span class="lc-value">{{ fmtVal(binding._energyValue, 1, ' kWh') }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.lighting-card {
  background: var(--bg-widget);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-width: 0;
  transition: all var(--transition-fast);
}
.lighting-card:hover {
  border-color: var(--border-glow);
  box-shadow: var(--shadow-glow);
}
.lighting-card > * + * { margin-top: 10px; }
.lighting-card.is-on { border-left: 3px solid var(--color-yellow); }
.lighting-card.is-off { border-left: 3px solid #666; opacity: 0.7; }
.lighting-card.has-fault { border-color: rgba(255, 61, 79, 0.5); }
.lc-hd {
  display: flex;
  align-items: center;
  min-width: 0;
}
.lc-hd > * + * { margin-left: 8px; }
.lc-icon {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 14px;
  font-weight: 600;
  color: #ffc107;
  background: rgba(255, 193, 7, 0.14);
}
.lc-name {
  flex: 1;
  min-width: 0;
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.lc-tags { display: flex; align-items: center; flex-shrink: 0; }
.lc-tags > * + * { margin-left: 6px; }
.mode-tag {
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 10px;
  color: var(--text-secondary);
  background: rgba(0, 180, 255, 0.12);
  white-space: nowrap;
}
.lc-bright { padding-top: 2px; }
.lc-bright-hd {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  color: var(--text-muted);
  margin-bottom: 6px;
}
.lc-bright-val {
  font-family: var(--font-digital);
  font-size: 15px;
  font-weight: 600;
  color: var(--text-accent);
}
.lc-bright-bar {
  height: 10px;
  background: rgba(255, 255, 255, 0.05);
  border-radius: 5px;
  overflow: hidden;
}
.lc-bright-fill {
  height: 100%;
  border-radius: 5px;
  background: linear-gradient(90deg, #ff9800, #ffc107);
  transition: width 0.6s ease;
}
.lc-stats {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid rgba(0, 150, 255, 0.1);
}
.lc-stat {
  display: flex;
  flex-direction: column;
  padding: 6px 8px;
  background: rgba(255, 255, 255, 0.02);
  border-radius: var(--radius-sm);
}
.lc-label {
  font-size: 12px;
  color: var(--text-muted);
}
.lc-value {
  margin-top: 2px;
  font-family: var(--font-digital);
  font-size: 16px;
  font-weight: 600;
  color: var(--text-accent);
}
</style>
