<script setup>
import { computed } from 'vue'

const props = defineProps({
  value: { type: Number, default: 0 },
  max: { type: Number, default: 100 },
  label: { type: String, default: '' },
  unit: { type: String, default: '%' },
  decimals: { type: Number, default: 0 },
  size: { type: Number, default: 120 },
  colorStops: {
    type: Array,
    default: () => [
      { pct: 0, color: '#00e676' },
      { pct: 60, color: '#ffc107' },
      { pct: 85, color: '#ff3d4f' }
    ]
  }
})

const pct = computed(() => Math.min(100, Math.max(0, (props.value / props.max) * 100)))

const currentColor = computed(() => {
  const stops = [...props.colorStops].sort((a, b) => a.pct - b.pct)
  for (let i = stops.length - 1; i >= 0; i--) {
    if (pct.value >= stops[i].pct) return stops[i].color
  }
  return stops[0].color
})

const radius = computed(() => props.size * 0.38)
const stroke = computed(() => props.size * 0.08)
const circumference = computed(() => 2 * Math.PI * radius.value)
const dashOffset = computed(() => circumference.value * (1 - pct.value / 100))
const center = computed(() => props.size / 2)
const fontSize = computed(() => props.size * 0.18)
</script>

<template>
  <div class="gauge-panel">
    <svg :width="size" :height="size" :viewBox="`0 0 ${size} ${size}`">
      <!-- 背景圆环 -->
      <circle
        :cx="center" :cy="center" :r="radius"
        fill="none"
        :stroke="'rgba(255,255,255,0.06)'"
        :stroke-width="stroke"
      />
      <!-- 值圆环 -->
      <circle
        :cx="center" :cy="center" :r="radius"
        fill="none"
        :stroke="currentColor"
        :stroke-width="stroke"
        stroke-linecap="round"
        :stroke-dasharray="circumference"
        :stroke-dashoffset="dashOffset"
        :transform="`rotate(-90 ${center} ${center})`"
        style="transition: stroke-dashoffset 0.6s ease, stroke 0.4s ease;"
        :style="{ filter: `drop-shadow(0 0 6px ${currentColor})` }"
      />
      <!-- 中心文字 -->
      <text
        :x="center" :y="center + fontSize * 0.1"
        text-anchor="middle"
        dominant-baseline="middle"
        :font-size="fontSize"
        :fill="currentColor"
        font-family="var(--font-digital)"
        font-weight="bold"
      >
        {{ $fmtVal(value, decimals) }}{{ unit }}
      </text>
    </svg>
    <div class="gauge-label" v-if="label">{{ label }}</div>
  </div>
</template>

<style scoped>
.gauge-panel {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.gauge-panel > * + * { margin-top: 4px; }
.gauge-label {
  font-size: 14px;
  color: var(--text-secondary);
  text-align: center;
}
</style>
