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
      </div>

      <div class="page-grid power-grid">
        <!-- 左栏：UPS -->
        <div class="left-col">
          <div v-for="section in zones.left" :key="section.code"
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
          <div v-for="section in zones.center" :key="section.code">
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

        <!-- 右栏：环境 + 趋势 -->
        <div class="right-col">
          <div v-for="section in zones.right" :key="section.code"
               :class="['panel panel-decorated', section.code === 'power-alarms' ? 'flex-1-panel' : '']">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">{{ section.name }}</div>

            <!-- 配电室环境 -->
            <template v-if="section.code === 'power-env'">
              <div class="env-cards">
                <DynamicWidget
                  v-for="b in section.bindings.filter(bi => bi.widget === 'metric-card')"
                  :key="b.xid"
                  :binding="b"
                  :sectionBindings="section.bindings"
                />
              </div>
              <DynamicWidget
                v-for="b in section.bindings.filter(bi => bi.widget === 'sensor-row')"
                :key="b.xid"
                :binding="b"
                :sectionBindings="section.bindings"
              />
            </template>

            <!-- 趋势 -->
            <template v-else>
              <DynamicWidget
                v-for="b in section.bindings"
                :key="b.xid || b.label"
                :binding="b"
                :alarmData="alarmData"
                :sectionBindings="section.bindings"
              />
            </template>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.power-grid {
  grid-template-columns: 380px 1fr 370px;
  grid-template-rows: 1fr;
  flex: 1;
  min-height: 0;
}

.left-col, .center-col, .right-col {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}
.left-col > * + *,
.center-col > * + *,
.right-col > * + * { margin-top: 8px; }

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

/* PDU 网格 */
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
