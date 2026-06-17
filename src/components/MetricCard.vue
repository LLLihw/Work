<script setup>
defineProps({
  label: { type: String, required: true },
  value: { type: [String, Number], default: '--' },
  unit: { type: String, default: '' },
  icon: { type: String, default: '' },
  status: { type: String, default: 'normal' },  // normal | warning | alarm
  trend: { type: Number, default: 0 },           // positive = up, negative = down
  size: { type: String, default: 'default' }     // small | default | large
})
</script>

<template>
  <div :class="['metric-card', `size-${size}`, `status-${status}`]">
    <div class="metric-header">
      <span class="metric-icon" v-if="icon">{{ icon }}</span>
      <span class="metric-label">{{ label }}</span>
    </div>
    <div class="metric-body">
      <span :class="['metric-value', `val-${size}`]">{{ value }}</span>
      <span class="metric-unit" v-if="unit">{{ unit }}</span>
    </div>
    <div class="metric-trend" v-if="trend !== 0">
      <span :class="['trend-arrow', trend > 0 ? 'up' : 'down']">
        {{ trend > 0 ? '▲' : '▼' }}
      </span>
      <span class="trend-value">{{ Math.abs(trend) }}%</span>
    </div>
  </div>
</template>

<style scoped>
.metric-card {
  background: var(--bg-widget);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 12px 16px;
  display: flex;
  flex-direction: column;
  transition: all var(--transition-fast);
  min-width: 0;
}
.metric-card > * + * { margin-top: 6px; }
.metric-card:hover {
  border-color: var(--border-glow);
  box-shadow: var(--shadow-glow);
}
.metric-card.status-warning {
  border-color: rgba(255, 193, 7, 0.4);
}
.metric-card.status-alarm {
  border-color: rgba(255, 61, 79, 0.4);
}
.metric-header {
  display: flex;
  align-items: center;
}
.metric-header > * + * { margin-left: 6px; }
.metric-icon { font-size: 18px; }
.metric-label {
  font-size: 14px;
  color: var(--text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.metric-body {
  display: flex;
  align-items: baseline;
}
.metric-body > * + * { margin-left: 6px; }
.metric-value {
  font-family: var(--font-digital);
  font-weight: bold;
  color: var(--text-accent);
  line-height: 1.1;
}
.val-default { font-size: 36px; }
.val-small { font-size: 26px; }
.val-large { font-size: 52px; }
.metric-unit {
  font-size: 15px;
  color: var(--text-muted);
}
.metric-trend {
  display: flex;
  align-items: center;
  font-size: 12px;
}
.metric-trend > * + * { margin-left: 4px; }
.trend-arrow.up { color: var(--color-red); }
.trend-arrow.down { color: var(--color-green); }
.trend-value { color: var(--text-secondary); }

.size-small { padding: 8px 12px; }
.size-large { padding: 16px 20px; }
</style>
