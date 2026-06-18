<script setup>
import { computed } from 'vue'
import { usePageData } from '../composables/usePageData'
import DynamicWidget from '../components/DynamicWidget.vue'
import StatusBadge from '../components/StatusBadge.vue'
import TrendChart from '../components/TrendChart.vue'

const props = defineProps({
  aisleId: { type: Number, required: true }
})

const pageCode = computed(() => `cold-aisle-${props.aisleId}`)

const { sections, zones, page, loading, alarmData } = usePageData(pageCode)

// 平均温度
const avgTemp = computed(() => {
  const sec = sections.value.find(s => s.code === 'temp-sensors')
  if (!sec) return '--'
  const temps = sec.bindings
    .map(b => Number(b._value))
    .filter(v => !isNaN(v))
  if (temps.length === 0) return '--'
  return (temps.reduce((a, b) => a + b, 0) / temps.length).toFixed(2)
})

// 通道状态
const aisleStatus = computed(() => {
  if (alarmData.value && alarmData.value.length > 0) {
    const hasCritical = alarmData.value.some(a => a.severity === 'critical')
    if (hasCritical) return 'alarm'
    return 'warning'
  }
  return 'normal'
})

// 合并温湿度趋势为双轴单图
const tempTrendSection = computed(() => findSection('temp-trend'))
const tempTrendData = computed(() => {
  const sec = tempTrendSection.value
  if (!sec) return { temp: [], humidity: [] }
  const tempB = sec.bindings.find(b => b.series === '温度')
  const humB  = sec.bindings.find(b => b.series === '湿度')
  return {
    temp: (tempB?._history || []).map(p => ({ time: p.time, value: p.value })),
    humidity: (humB?._history || []).map(p => ({ time: p.time, value: p.value })),
  }
})

function findSection(code) {
  return sections.value.find(s => s.code === code)
}

// 设备统计（从 device-stats section 读取，API 无数据时兜底 32 台）
const deviceStats = computed(() => {
  const sec = findSection('device-stats')
  if (!sec) return { online: 32, offline: 0, alarm: 0, total: 32 }
  let online = 0, offline = 0, alarm = 0
  for (const b of sec.bindings) {
    const v = Number(b._value)
    if (isNaN(v)) continue
    if (b.label === '在线') online = v
    else if (b.label === '离线') offline = v
    else if (b.label === '告警') alarm = v
  }
  // API 无数据时使用默认值
  if (online === 0 && offline === 0) {
    return { online: 32, offline: 0, alarm: 0, total: 32 }
  }
  return { online, offline, alarm, total: online + offline }
})
</script>

<template>
  <div class="page-container">
    <div v-if="loading" class="loading-overlay">
      <div class="loading-spinner"></div>
      <span>加载中...</span>
    </div>

    <template v-if="!loading && page">
      <!-- 顶部信息栏 -->
      <div class="status-bar">
        <span class="aisle-title">{{ page.name }}</span>
        <StatusBadge :status="aisleStatus" size="large" />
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

      <div class="page-grid cold-grid">
        <!-- 左栏 -->
        <div class="left-col">
          <div v-for="section in zones.left.filter(s => s.code !== 'device-stats')" :key="section.code"
               class="panel panel-decorated"
               :class="(section.code === 'env-safety' || section.code === 'aisle-alarms') ? 'flex-1-panel' : ''">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">{{ section.name }}</div>

            <!-- 温湿度传感器网格 -->
            <template v-if="section.code === 'temp-sensors'">
              <div class="sensor-grid">
                <DynamicWidget
                  v-for="b in section.bindings"
                  :key="b.xid"
                  :binding="b"
                  :sectionBindings="section.bindings"
                />
              </div>
              <div class="temp-stats">
                <span class="text-sm text-muted">平均: {{ avgTemp }}°C</span>
              </div>
            </template>

            <!-- 热力图 -->
            <template v-else-if="section.code === 'heat-map'">
              <DynamicWidget
                v-for="b in section.bindings"
                :key="b.xid"
                :binding="b"
                :sectionBindings="(findSection('temp-sensors')?.bindings || [])"
              />
            </template>

            <!-- 环境安全传感器 -->
            <template v-else-if="section.code === 'env-safety'">
              <div class="sensor-section">
                <div class="sensor-subtitle">烟雾探测器</div>
                <DynamicWidget
                  v-for="b in section.bindings.filter(bi => bi.label.includes('烟雾'))"
                  :key="b.xid"
                  :binding="b"
                  :sectionBindings="section.bindings"
                />
              </div>
              <div class="sensor-section">
                <div class="sensor-subtitle">水浸检测</div>
                <DynamicWidget
                  v-for="b in section.bindings.filter(bi => bi.label.includes('水浸'))"
                  :key="b.xid"
                  :binding="b"
                  :sectionBindings="section.bindings"
                />
              </div>
            </template>

            <!-- 通用 -->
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

        <!-- 中栏 -->
        <div class="center-col">
          <div v-for="section in zones.center" :key="section.code"
               :class="['panel panel-decorated', section.code === 'ac-group' ? 'flex-1-panel' : '']">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">
              {{ section.name }}
              <span v-if="section.code === 'ac-group'" class="ac-count">共 {{ section.bindings.length }} 台</span>
            </div>

            <!-- 精密空调组 -->
            <template v-if="section.code === 'ac-group'">
              <div :class="['ac-grid', `ac-cols-${Math.min(section.bindings.length, 3)}`]">
                <DynamicWidget
                  v-for="b in section.bindings"
                  :key="b.xid"
                  :binding="b"
                  :sectionBindings="section.bindings"
                />
              </div>
            </template>

            <!-- 24h 温湿度趋势（双轴单图） -->
            <template v-else-if="section.code === 'temp-trend'">
              <TrendChart
                :data="tempTrendData.temp"
                :secondaryData="tempTrendData.humidity"
                color="#ff6b6b"
                secondaryColor="#5dade2"
                unit="°C"
                secondaryUnit="%RH"
                height="200px"
                :min="15"
                :max="35"
                :secondaryMin="30"
                :secondaryMax="70"
              />
            </template>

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

        <!-- 右栏 -->
        <div class="right-col">
          <div v-for="section in zones.right" :key="section.code"
               :class="['panel panel-decorated', section.code === 'pdu-branches' ? 'pdu-main-panel' : '']">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">
              {{ section.name }}
              <span v-if="section.code === 'pdu-branches'" class="ac-count">— 冷通道{{ props.aisleId }}精密配电柜</span>
            </div>

            <!-- PDU 支路 -->
            <template v-if="section.code === 'pdu-branches'">
              <div class="pdu-branches">
                <DynamicWidget
                  v-for="b in section.bindings"
                  :key="b.xid"
                  :binding="b"
                  :sectionBindings="section.bindings"
                />
              </div>
            </template>

            <!-- 空调统计 -->
            <template v-else-if="section.code === 'ac-stats'">
              <DynamicWidget
                v-for="b in section.bindings"
                :key="b.xid"
                :binding="b"
                :sectionBindings="(findSection('ac-group')?.bindings || [])"
              />
            </template>

            <!-- 告警 -->
            <template v-else-if="section.code === 'aisle-alarms'">
              <DynamicWidget
                v-for="b in section.bindings"
                :key="b.xid"
                :binding="b"
                :alarmData="alarmData"
                :sectionBindings="section.bindings"
              />
            </template>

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
.cold-grid {
  grid-template-columns: 320px 1fr 380px;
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

.left-col, .center-col, .right-col {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}
.left-col > * + *,
.center-col > * + *,
.right-col > * + * { margin-top: 8px; }

.flex-1-panel {
  flex: 1;
}

/* 右栏 PDU 撑满高度 */
.pdu-main-panel {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.pdu-main-panel .panel-title {
  flex-shrink: 0;
}
.right-col > .panel:not(.pdu-main-panel) {
  flex-shrink: 0;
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
.aisle-title {
  font-size: 22px;
  font-weight: 600;
  color: var(--text-primary);
  letter-spacing: 4px;
}

/* 传感器 */
.sensor-grid {
  display: flex;
  flex-direction: column;
  max-height: 140px;
  overflow-y: auto;
}
.sensor-grid > * + * { margin-top: 4px; }
.temp-stats {
  display: flex;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid rgba(0,150,255,0.1);
}
.temp-stats > * + * { margin-left: 14px; }
.sensor-section {
  margin-bottom: 10px;
}
.sensor-section:last-child {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
}
.sensor-subtitle {
  font-size: 13px;
  color: var(--text-muted);
  margin-bottom: 6px;
  padding-left: 4px;
}

/* 空调网格 */
.ac-count {
  font-size: 14px;
  color: var(--text-muted);
  font-weight: normal;
  letter-spacing: 1px;
  margin-left: auto;
}
.ac-grid {
  display: grid;
  gap: 8px;
  max-height: 420px;
  overflow-y: auto;
}
.ac-cols-1 { grid-template-columns: 1fr; }
.ac-cols-2 { grid-template-columns: repeat(2, 1fr); }
.ac-cols-3 { grid-template-columns: repeat(2, 1fr); }

/* PDU 支路 */
.pdu-branches {
  display: flex;
  flex-direction: column;
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}
.pdu-branches > * + * { margin-top: 3px; }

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
