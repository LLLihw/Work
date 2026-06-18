<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import StatusBadge from './StatusBadge.vue'

const props = defineProps({
  areas: {
    type: Array,
    default: () => []
    // [{ id, name, type, status, temp, humidity, deviceCount, alarmCount }]
  }
})

const router = useRouter()

function getAreaStyle(area) {
  const colors = {
    normal: { border: 'rgba(0,230,118,0.5)', bg: 'rgba(0,230,118,0.06)', glow: 'rgba(0,230,118,0.15)' },
    warning: { border: 'rgba(255,193,7,0.5)', bg: 'rgba(255,193,7,0.08)', glow: 'rgba(255,193,7,0.15)' },
    alarm: { border: 'rgba(255,61,79,0.5)', bg: 'rgba(255,61,79,0.08)', glow: 'rgba(255,61,79,0.15)' }
  }
  return colors[area.status] || colors.normal
}

function goToArea(area) {
  if (area.type === 'cold-aisle') {
    router.push(`/cold-aisle/${area.id}`)
  } else if (area.type === 'power-room') {
    router.push('/power-room')
  }
}

function getIcon(type) {
  return type === 'cold-aisle' ? '❄' : '⚡'
}
</script>

<template>
  <div class="floor-plan">
    <!-- 机房轮廓 -->
    <svg class="floor-bg" viewBox="0 0 600 280" preserveAspectRatio="xMidYMid meet">
      <!-- 外轮廓 -->
      <rect x="10" y="10" width="580" height="260" rx="8"
        fill="rgba(0,150,255,0.03)" stroke="rgba(0,150,255,0.15)" stroke-width="1.5" stroke-dasharray="8,4" />
      <!-- 网格线 -->
      <line x1="300" y1="0" x2="300" y2="280" stroke="rgba(0,150,255,0.06)" stroke-width="1" />
      <line x1="0" y1="140" x2="600" y2="140" stroke="rgba(0,150,255,0.06)" stroke-width="1" />

      <!-- 标签 -->
      <text x="300" y="8" text-anchor="middle" fill="#557799" font-size="10">机房平面示意图</text>
      <text x="15" y="278" fill="#446688" font-size="9">数据机房总面积: 320m²</text>
    </svg>

    <!-- 区域卡片 -->
    <div class="area-cards">
      <div
        v-for="area in areas"
        :key="area.id"
        :class="['area-card', `status-${area.status}`]"
        :style="{
          borderColor: getAreaStyle(area).border,
          background: getAreaStyle(area).bg,
          boxShadow: `0 0 20px ${getAreaStyle(area).glow}`
        }"
        @click="goToArea(area)"
      >
        <div class="area-header">
          <span class="area-icon">{{ getIcon(area.type) }}</span>
          <span class="area-name">{{ area.name }}</span>
          <StatusBadge :status="area.status" size="small" :showText="false" />
        </div>
        <div class="area-metrics">
          <div v-if="area.temp !== null" class="area-metric">
            <span class="am-label">温度</span>
            <span class="am-value">{{ area.temp }}°C</span>
          </div>
          <div v-if="area.humidity !== null" class="area-metric">
            <span class="am-label">湿度</span>
            <span class="am-value">{{ area.humidity }}%</span>
          </div>
          <div class="area-metric">
            <span class="am-label">设备</span>
            <span class="am-value">{{ area.deviceCount }}台</span>
          </div>
        </div>
        <div v-if="area.alarmCount > 0" class="area-alarm-badge">
          {{ area.alarmCount }} 告警
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.floor-plan {
  position: relative;
  width: 100%;
  aspect-ratio: 600 / 280;
  min-height: 200px;
  max-height: 320px;
  height: 280px; /* Chrome <88 aspect-ratio fallback */
}
.floor-bg {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 100%;
}
.area-cards {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  padding: 30px 20px 24px;
}
.area-card {
  border: 1px solid;
  border-radius: var(--radius-md);
  padding: 12px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  justify-content: center;
  transition: all var(--transition-fast);
  backdrop-filter: blur(5px);
  position: relative;
  /* backdrop-filter 不支持时的兜底（Android Chrome 80） */
  background: rgba(8, 28, 55, 0.75);
}
.area-card > * + * { margin-top: 10px; }
.area-card:hover {
  transform: translateY(-2px);
}
.area-header {
  display: flex;
  align-items: center;
}
.area-header > * + * { margin-left: 8px; }
.area-icon { font-size: 18px; }
.area-name {
  flex: 1;
  font-size: 17px;
  font-weight: 600;
  color: var(--text-primary);
}
.area-metrics {
  display: flex;
}
.area-metrics > * + * { margin-left: 14px; }
.area-metric {
  display: flex;
  flex-direction: column;
}
.area-metric > * + * { margin-top: 3px; }
.am-label {
  font-size: 12px;
  color: var(--text-muted);
}
.am-value {
  font-family: var(--font-digital);
  font-size: 15px;
  color: var(--text-accent);
}
.area-alarm-badge {
  position: absolute;
  top: 6px;
  right: 6px;
  background: var(--color-red);
  color: #fff;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 10px;
  animation: blink 1.2s ease-in-out infinite;
}
</style>
