<script setup>
import { computed } from 'vue'
import { usePageData } from '../composables/usePageData'
import DynamicWidget from '../components/DynamicWidget.vue'
import TrendChart from '../components/TrendChart.vue'
import StatusBadge from '../components/StatusBadge.vue'

const { sections, zones, page, loading, alarmData } = usePageData('power-room')

const roomStatus = computed(() => {
  if (alarmData.value && alarmData.value.length > 0) {
    const hasCritical = alarmData.value.some(a => a.severity === 'critical')
    if (hasCritical) return 'alarm'
    return 'warning'
  }
  return 'normal'
})

function findSection(code) {
  return sections.value.find(s => s.code === code)
}

// 设备统计（配电室固定值：UPS×3 + PDU×4 = 7台）
const deviceStats = computed(() => {
  const sec = findSection('device-stats')
  let online = 0, offline = 0, alarm = 0
  if (sec) {
    for (const b of sec.bindings) {
      const v = Number(b._value)
      if (isNaN(v)) continue
      if (b.label === '在线') online = v
      else if (b.label === '离线') offline = v
      else if (b.label === '告警') alarm = v
    }
  }
  // API 无数据时使用固定值
  if (online === 0 && offline === 0) {
    return { online: 7, offline: 0, alarm: 0, total: 7 }
  }
  return { online, offline, alarm, total: online + offline }
})

// 配电柜有功功率趋势 — 4柜合并为单图多系列
const pduTrendSeriesList = computed(() => {
  const sec = findSection('pdu-trends')
  if (!sec) return []
  return (sec.bindings || [])
    .filter(b => b.group === 'pdu-power')
    .map(b => ({
      name: b.series || b.label,
      data: (b._history || []).map(p => ({ time: p.time, value: p.value })),
      color: b.color || '#00d4ff',
    }))
})

// UPS负载率趋势 — 3台UPS合并为单图多系列
const upsTrendSeriesList = computed(() => {
  const sec = findSection('ups-load-trend')
  if (!sec) return []
  return (sec.bindings || [])
    .filter(b => b.group === 'ups-load')
    .map(b => ({
      name: b.series || b.label,
      data: (b._history || []).map(p => ({ time: p.time, value: p.value })),
      color: b.color || '#00d4ff',
    }))
})
</script>

<template>
  <div class="page-container">
    <div v-if="loading" class="loading-overlay">
      <div class="loading-spinner"></div>
      <span>加载中...</span>
    </div>

    <template v-if="!loading && page">
      <!-- 顶部 -->
      <div class="status-bar">
        <span class="room-title">配电室</span>
        <StatusBadge :status="roomStatus" size="large" />
        <div class="quick-stats">
          <div class="qs-item">
            <span class="qs-label">设备总数</span>
            <span class="qs-value">{{ deviceStats.total }}</span>
          </div>
          <div class="qs-item">
            <span class="qs-label">在线</span>
            <span class="qs-value status-normal">{{ deviceStats.online }}</span>
          </div>
          <div class="qs-item">
            <span class="qs-label">离线</span>
            <span class="qs-value status-offline">{{ deviceStats.offline }}</span>
          </div>
          <div class="qs-item">
            <span class="qs-label">告警</span>
            <span class="qs-value status-alarm blink">{{ deviceStats.alarm }}</span>
          </div>
        </div>
      </div>

      <div class="page-grid power-grid">
        <!-- 左栏：UPS -->
        <div class="left-col">
          <div v-for="section in zones.left.filter(s => s.code !== 'device-stats')" :key="section.code"
               :class="section.code === 'ups-units' ? 'ups-container' : ''">
            <!-- UPS 单元：每台 UPS 一个卡片，均分高度 -->
            <template v-if="section.code === 'ups-units'">
              <DynamicWidget
                v-for="b in section.bindings"
                :key="b.xid"
                :binding="b"
                :sectionBindings="section.bindings"
              />
            </template>
            <template v-else>
              <div class="panel panel-decorated">
                <div class="corner-bl"></div><div class="corner-tr"></div>
                <div class="panel-title">{{ section.name }}</div>
                <DynamicWidget
                  v-for="b in section.bindings"
                  :key="b.xid || b.label"
                  :binding="b"
                  :alarmData="alarmData"
                  :sectionBindings="section.bindings"
                />
              </div>
            </template>
          </div>
        </div>

        <!-- 中栏：PDU 2x2 + 告警 -->
        <div class="center-col">
          <div v-for="section in zones.center" :key="section.code"
               :class="section.code === 'pdu-grid' ? 'pdu-grid-wrapper' : ''">
            <!-- PDU 网格 -->
            <template v-if="section.code === 'pdu-grid'">
              <div class="pdu-grid">
                <DynamicWidget
                  v-for="b in section.bindings"
                  :key="b.xid"
                  :binding="b"
                  :sectionBindings="section.bindings"
                />
              </div>
            </template>

            <!-- 配电柜有功功率趋势（单图多系列） -->
            <template v-else-if="section.code === 'pdu-trends'">
              <div class="panel panel-decorated">
                <div class="corner-bl"></div><div class="corner-tr"></div>
                <div class="panel-title">{{ section.name }}</div>
                <TrendChart
                  v-if="pduTrendSeriesList.length"
                  :seriesList="pduTrendSeriesList"
                  unit="kW"
                  height="180px"
                  :showLegend="true"
                  :min="0"
                />
              </div>
            </template>

            <!-- UPS负载率趋势（单图多系列） -->
            <template v-else-if="section.code === 'ups-load-trend'">
              <div class="panel panel-decorated">
                <div class="corner-bl"></div><div class="corner-tr"></div>
                <div class="panel-title">{{ section.name }}</div>
                <TrendChart
                  v-if="upsTrendSeriesList.length"
                  :seriesList="upsTrendSeriesList"
                  unit="%"
                  height="140px"
                  :showLegend="true"
                  :min="0"
                  :max="100"
                />
              </div>
            </template>

            <!-- 告警 -->
            <template v-else-if="section.code === 'power-alarms'">
              <div class="panel panel-decorated">
                <div class="corner-bl"></div><div class="corner-tr"></div>
                <div class="panel-title">{{ section.name }}</div>
                <DynamicWidget
                  v-for="b in section.bindings"
                  :key="b.xid"
                  :binding="b"
                  :alarmData="alarmData"
                  :sectionBindings="section.bindings"
                />
              </div>
            </template>

            <template v-else>
              <div class="panel panel-decorated">
                <div class="corner-bl"></div><div class="corner-tr"></div>
                <div class="panel-title">{{ section.name }}</div>
                <DynamicWidget
                  v-for="b in section.bindings"
                  :key="b.xid || b.label"
                  :binding="b"
                  :alarmData="alarmData"
                  :sectionBindings="section.bindings"
                />
              </div>
            </template>
          </div>
        </div>

      </div>
    </template>
  </div>
</template>

<style scoped>
.power-grid {
  grid-template-columns: 380px 1fr;
  grid-template-rows: 1fr;
  flex: 1;
  min-height: 0;
}

.status-bar .quick-stats {
  display: flex;
  margin-left: auto;
}
.status-bar .quick-stats > * + * { margin-left: 20px; }
.status-bar .qs-item {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.status-bar .qs-item > * + * { margin-top: 2px; }
.status-bar .qs-label {
  font-size: 13px;
  color: var(--text-muted);
}
.status-bar .qs-value {
  font-family: var(--font-digital);
  font-size: 22px;
  font-weight: 700;
  color: var(--text-accent);
}

.left-col, .center-col {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}
.left-col > * + *,
.center-col > * + * { margin-top: 8px; }

/* UPS 三台均分左栏高度 */
.ups-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.ups-container > * + * { margin-top: 8px; }
.ups-container :deep(.ups-card-dyn) {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}

/* 面板撑满剩余高度 */
.flex-1-panel {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.status-bar {
  display: flex;
  align-items: center;
  padding: 8px 16px;
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  flex-shrink: 0;
}
.status-bar > * + * { margin-left: 16px; }
.room-title {
  font-size: 22px;
  font-weight: 600;
  color: var(--text-primary);
  letter-spacing: 4px;
}

/* PDU 网格 — 撑满中栏高度 */
.pdu-grid-wrapper {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.pdu-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  grid-template-rows: repeat(2, 1fr);
  gap: 8px;
  flex: 1;
  min-height: 0;
}

/* 环境卡片 */
.env-cards {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  margin-bottom: 8px;
}

.loading-overlay {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 100;
  background: rgba(8, 13, 24, 0.8);
  color: var(--text-secondary);
  font-size: 16px;
}
.loading-overlay > * + * { margin-top: 12px; }
.loading-spinner {
  width: 48px;
  height: 48px;
  border: 3px solid rgba(0, 180, 255, 0.2);
  border-top-color: var(--color-cyan);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
</style>
