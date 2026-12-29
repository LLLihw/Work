<script setup>
import { computed } from 'vue'

const props = defineProps({
  binding: { type: Object, required: true },
})

const cfg = computed(() => props.binding.config || {})
const raw = computed(() => props.binding._value)
const offline = computed(() => raw.value == null || raw.value === '' || props.binding._status === 'offline')
const alarm = computed(() => !offline.value && Number(raw.value) === 0)
const state = computed(() => (offline.value ? 'offline' : alarm.value ? 'alarm' : 'normal'))
const text = computed(() => {
  if (state.value === 'offline') return cfg.value.offlineText || '离线'
  if (state.value === 'alarm') return cfg.value.alarmText || '告警'
  return cfg.value.normalText || '正常'
})
const compact = computed(() => !!cfg.value.compact)
</script>

<template>
  <div :class="['bool-card', state, { compact }]">
    <span class="bool-dot"></span>
    <span class="bool-label" :title="binding.label">{{ binding.label }}</span>
    <span class="bool-state">{{ text }}</span>
  </div>
</template>

<style scoped>
.bool-card {
  display: flex;
  align-items: center;
  min-width: 0;
  padding: 12px 14px;
  border: 1px solid var(--border-color);
  border-left: 3px solid var(--color-green);
  border-radius: var(--radius-md);
  background: var(--bg-widget);
  transition: all var(--transition-fast);
}
.bool-card > * + * { margin-left: 8px; }
.bool-card:hover {
  border-color: var(--border-glow);
  box-shadow: var(--shadow-glow);
}
.bool-card.compact { padding: 8px 10px; }
.bool-card.alarm {
  border-color: rgba(255, 61, 79, 0.45);
  border-left-color: var(--color-red);
  background: rgba(255, 61, 79, 0.08);
}
.bool-card.offline {
  border-left-color: #666;
  opacity: 0.7;
}
.bool-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
  background: var(--color-green);
  box-shadow: 0 0 6px var(--color-green);
}
.bool-card.alarm .bool-dot {
  background: var(--color-red);
  box-shadow: 0 0 8px var(--color-red);
  animation: bool-blink 1.4s ease-in-out infinite;
}
.bool-card.offline .bool-dot {
  background: #666;
  box-shadow: none;
}
.bool-label {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 14px;
  color: var(--text-secondary);
}
.bool-state {
  flex-shrink: 0;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  color: var(--color-green);
  background: rgba(0, 230, 118, 0.12);
}
.bool-card.alarm .bool-state {
  color: var(--color-red);
  background: rgba(255, 61, 79, 0.16);
}
.bool-card.offline .bool-state {
  color: #8b95a5;
  background: rgba(148, 163, 184, 0.12);
}
.bool-card.compact .bool-label { font-size: 13px; }
.bool-card.compact .bool-state { padding: 1px 6px; font-size: 11px; }
@keyframes bool-blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.35; }
}
</style>
