<script setup>
import { computed } from 'vue'
import { usePageData } from '../composables/usePageData'
import DynamicWidget from '../components/DynamicWidget.vue'
import StatusBadge from '../components/StatusBadge.vue'
import FloorPlan from '../components/FloorPlan.vue'
import TrendChart from '../components/TrendChart.vue'

const { sections, zones, page, loading, alarmData } = usePageData('overview')

// 系统状态（从 systemStatus 可见的第一个状态推导，默认为 normal）
const systemStatus = computed(() => {
  // 检查是否有特殊状态
  if (alarmData.value && alarmData.value.some(a => a.severity === 'critical')) return 'alarm'
  if (alarmData.value && alarmData.value.some(a => a.severity === 'major')) return 'warning'
  return 'normal'
})

const STATUS_LABELS = { normal: '系统正常', warning: '系统告警', alarm: '系统故障' }

// 设备统计（从数据点推断）
const deviceStats = computed(() => {
  // 尝试从数据点获取：iot_monitor_device_cnt
  const sec = sections.value.find(s => s.code === 'device-online-rate')
  const binding = sec?.bindings?.find(b => b.xid === 'iot_monitor_device_cnt')
  const online = binding?._value || 128
  const total = 128
  const alarmCount = alarmData.value?.length || 0
  const offlineCount = Math.max(0, total - online - alarmCount)
  return { total, online: online - alarmCount, offline: Math.max(0, offlineCount), alarm: alarmCount }
})

// FloorPlan 区域数据（从 area-card bindings 读取 temp/humi 子xid 解析值）
const floorAreas = computed(() => {
  const sec = sections.value.find(s => s.code === 'floor-plan')
  if (!sec) return []
  return (sec.bindings || []).map((b, i) => ({
    id: i + 1,
    name: b.label || '',
    type: (b.config && b.config.type) || (i < 3 ? 'cold-aisle' : 'power-room'),
    status: b._status || 'normal',
    temp: b._tempValue != null ? b._tempValue : '--',
    humidity: b._humiValue != null ? b._humiValue : '--',
    deviceCount: 32,
    alarmCount: b._status === 'alarm' ? 1 : 0,
  }))
})

// 查找 section 的辅助函数
function findSection(code) {
  return sections.value.find(s => s.code === code)
}

// 24h 功率趋势 — 合并为单图多系列
const powerTrendSeriesList = computed(() => {
  const sec = findSection('power-trend-24h')
  if (!sec) return []
  return (sec.bindings || [])
    .filter(b => b.group === 'overview-power-trend')
    .map(b => ({
      name: b.series || b.label,
      data: (b._history || []).map(p => ({ time: p.time, value: p.value })),
      color: b.color || '#00d4ff',
    }))
})

// 24h 告警趋势（从 alarm-trend-monthly 获取）
const alarmTrendData = computed(() => {
  const sec = findSection('alarm-trend-monthly')
  if (!sec) return []
  const b = sec.bindings?.[0]
  return (b?._history || []).map(p => ({ time: p.time, value: p.value }))
})

// 环境数据 — 从 env-overview section 的 bindings 取值
const envData = computed(() => {
  const sec = findSection('env-overview')
  if (!sec) return {}
  const byXid = {}
  for (const b of sec.bindings) {
    byXid[b.xid] = { label: b.label, value: b._value, unit: b._unit || b.unit, status: b._status }
  }
  return byXid
})

// PUE 能效 — 从 pue-monitor section 计算
const pueData = computed(() => {
  const sec = findSection('pue-monitor')
  if (!sec) return { pue: '--', itPower: '--', totalPower: '--', status: 'normal', statusLabel: '--' }
  const itB = sec.bindings.find(b => b.label === 'IT负载')
  const totalB = sec.bindings.find(b => b.label === '总功率')
  const itPower = itB?._value != null ? Number(itB._value) : null
  const totalPower = totalB?._value != null ? Number(totalB._value) : null
  if (itPower != null && totalPower != null && itPower > 0) {
    const pue = totalPower / itPower
    const pueStr = pue.toFixed(2)
    let status = 'normal', statusLabel = '优秀'
    if (pue > 2.0) { status = 'alarm'; statusLabel = '较差' }
    else if (pue > 1.6) { status = 'warning'; statusLabel = '一般' }
    else if (pue > 1.2) { statusLabel = '良好' }
    return { pue: pueStr, itPower: itPower.toFixed(1), totalPower: totalPower.toFixed(1), status, statusLabel }
  }
  return { pue: '--', itPower: itPower?.toFixed(1) || '--', totalPower: totalPower?.toFixed(1) || '--', status: 'normal', statusLabel: '--' }
})
</script>

<template>
  <div class="page-container">
    <!-- 加载遮罩 -->
    <div v-if="loading" class="loading-overlay">
      <div class="loading-spinner"></div>
      <span>数据加载中...</span>
    </div>

    <template v-if="!loading && page">
      <!-- 顶部状态栏 -->
      <div class="status-bar">
        <StatusBadge :status="systemStatus" size="large" :text="STATUS_LABELS[systemStatus]" />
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
        <div class="status-right"></div>
      </div>

      <!-- 主体三栏 -->
      <div class="page-grid overview-grid">
        <!-- 左栏 -->
        <div class="left-col">
          <div v-for="section in zones.left" :key="section.code" class="panel panel-decorated" :style="section.code === 'ups-status' ? { flex: 1 } : {}">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">{{ section.name }}</div>

            <!-- 总功耗：仪表盘 + 数据行 -->
            <template v-if="section.code === 'total-power-gauge'">
              <div class="flex-center" style="padding:8px 0">
                <DynamicWidget
                  v-for="b in section.bindings"
                  :key="b.xid"
                  :binding="b"
                  :sectionBindings="section.bindings"
                />
              </div>
              <div class="data-row">
                <span class="data-label">额定功率</span>
                <span class="data-value">{{ (section.bindings[0]?.config?.max || 200) }} kW</span>
              </div>
              <div class="data-row">
                <span class="data-label">负载率</span>
                <span class="data-value">{{ section.bindings[0]?._value != null ? ((Number(section.bindings[0]._value) / (section.bindings[0]?.config?.max || 200)) * 100).toFixed(1) : '--' }}%</span>
              </div>
            </template>

            <!-- UPS 状态：多指标卡片 -->
            <template v-else-if="section.code === 'ups-status'">
              <div class="ups-summary">
                <div class="ups-status-row" v-if="section.bindings[0]">
                  <span class="data-label">运行模式</span>
                  <StatusBadge :status="section.bindings[0]._status || 'normal'" />
                </div>
                <DynamicWidget
                  v-for="b in section.bindings"
                  :key="b.xid"
                  :binding="b"
                  :sectionBindings="section.bindings"
                />
              </div>
            </template>

            <!-- 环境概览：紧凑内联显示 -->
            <template v-else-if="section.code === 'env-overview'">
              <div class="env-overview">
                <div class="env-row">
                  <div class="env-item">
                    <span class="env-label">平均温度</span>
                    <span class="value-medium">
                      {{ envData['00020002']?.value ?? '--' }}<span class="value-unit">°C</span>
                    </span>
                  </div>
                  <div class="env-item">
                    <span class="env-label">平均湿度</span>
                    <span class="value-medium">
                      {{ envData['00020001']?.value ?? '--' }}<span class="value-unit">%RH</span>
                    </span>
                  </div>
                </div>
              </div>
            </template>

            <!-- 通用区块渲染 -->
            <template v-else>
              <DynamicWidget
                v-for="b in section.bindings"
                :key="b.xid || b.label"
                :binding="b"
                :alarmData="b.widget === 'alarm-list' ? alarmData : null"
                :sectionBindings="section.bindings"
              />
            </template>
          </div>
        </div>

        <!-- 中栏 -->
        <div class="center-col">
          <!-- 机房区域总览 -->
          <div class="panel panel-decorated" style="flex:1">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">机房区域总览</div>
            <FloorPlan :areas="floorAreas" />
          </div>

          <!-- 24h 功率趋势（单图多系列） -->
          <div class="panel panel-decorated">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">24h 功率趋势</div>
            <TrendChart
              v-if="powerTrendSeriesList.length"
              :seriesList="powerTrendSeriesList"
              unit="kW"
              height="180px"
              :showLegend="true"
              :min="0"
            />
          </div>

          <!-- 每日告警趋势（近30天） -->
          <div class="panel panel-decorated">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">每日告警趋势</div>
            <DynamicWidget
              v-for="b in (findSection('alarm-trend-monthly')?.bindings || [])"
              :key="b.label"
              :binding="{ ...b, _history: alarmTrendData }"
              :sectionBindings="findSection('alarm-trend-monthly')?.bindings"
            />
          </div>
        </div>

        <!-- 右栏 -->
        <div class="right-col">
          <div v-for="section in zones.right" :key="section.code"
               class="panel panel-decorated"
               :style="(section.code === 'alarm-list' || section.code === 'device-online-rate') ? { flex: 1 } : {}">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">{{ section.name }}</div>

            <!-- PUE 能效 -->
            <template v-if="section.code === 'pue-monitor'">
              <div class="pue-display">
                <div :class="['pue-main', 'status-' + pueData.status]">
                  <span class="pue-value">{{ pueData.pue }}</span>
                  <span class="pue-tag">{{ pueData.statusLabel }}</span>
                </div>
                <div class="pue-details">
                  <div class="pue-item">
                    <span class="pue-item-label">IT 负载</span>
                    <span class="pue-item-val">{{ pueData.itPower }}<small> kW</small></span>
                  </div>
                  <div class="pue-item">
                    <span class="pue-item-label">总功率</span>
                    <span class="pue-item-val">{{ pueData.totalPower }}<small> kW</small></span>
                  </div>
                </div>
              </div>
            </template>

            <!-- 实时告警 -->
            <template v-else-if="section.code === 'alarm-list'">
              <DynamicWidget
                v-for="b in section.bindings"
                :key="b.xid"
                :binding="b"
                :alarmData="alarmData"
                :sectionBindings="section.bindings"
              />
            </template>

            <!-- 设备在线率 -->
            <template v-else-if="section.code === 'device-online-rate'">
              <div class="flex-center" style="padding:8px 0">
                <DynamicWidget
                  v-for="b in section.bindings"
                  :key="b.xid"
                  :binding="{ ...b, _value: deviceStats.online }"
                  :sectionBindings="section.bindings"
                />
              </div>
              <div class="data-row">
                <span class="data-label">在线率</span>
                <span class="data-value">{{ ((deviceStats.online / deviceStats.total) * 100).toFixed(1) }}%</span>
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
      </div>
    </template>
  </div>
</template>

<style scoped>
.overview-grid {
  grid-template-columns: 320px 1fr 340px;
  grid-template-rows: 1fr;
  flex: 1;
  min-height: 0;
}

.left-col, .right-col {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}
.left-col > * + *,
.right-col > * + * { margin-top: 8px; }
.center-col {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}
.center-col > * + * { margin-top: 8px; }

/* 顶部状态栏 */
.status-bar {
  display: flex;
  align-items: center;
  padding: 8px 16px;
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  flex-shrink: 0;
}
.status-bar > * + * { margin-left: 20px; }
.quick-stats {
  display: flex;
  margin-left: 20px;
}
.quick-stats > * + * { margin-left: 16px; }
.qs-item {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.qs-item > * + * { margin-top: 2px; }
.qs-label {
  font-size: 13px;
  color: var(--text-muted);
}
.qs-value {
  font-family: var(--font-digital);
  font-size: 22px;
  font-weight: 700;
  color: var(--text-accent);
}
.status-right {
  margin-left: auto;
}

/* UPS */
.ups-summary {
  display: flex;
  flex-direction: column;
}
.ups-summary > * + * { margin-top: 4px; }
.ups-status-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 0;
  border-bottom: 1px solid rgba(0,150,255,0.08);
}

/* 环境 */
.env-overview {
  display: flex;
  flex-direction: column;
}
.env-overview > * + * { margin-top: 4px; }
.env-row {
  display: flex;
  margin-bottom: 8px;
}
.env-row > * + * { margin-left: 16px; }
.env-row > * {
  flex: 1;
}

/* 趋势多系列 */
.trend-multi-wrapper {
  display: flex;
  flex-direction: column;
}

/* PUE 能效 */
.pue-display {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.pue-main {
  display: flex;
  align-items: baseline;
  margin-bottom: 10px;
  padding: 6px 14px;
  border-radius: var(--radius-md);
  background: var(--bg-widget);
}
.pue-main > * + * { margin-left: 8px; }
.pue-value {
  font-family: var(--font-digital);
  font-size: 42px;
  font-weight: 700;
  line-height: 1;
  color: var(--text-accent);
}
.pue-main.status-normal .pue-value { color: var(--color-green); text-shadow: 0 0 12px rgba(0,230,118,0.4); }
.pue-main.status-warning .pue-value { color: var(--color-yellow); text-shadow: 0 0 12px rgba(255,193,7,0.4); }
.pue-main.status-alarm .pue-value { color: var(--color-red); text-shadow: 0 0 12px rgba(255,61,79,0.4); }
.pue-tag {
  font-size: 13px;
  padding: 2px 10px;
  border-radius: 10px;
  font-weight: 600;
}
.pue-main.status-normal .pue-tag { background: rgba(0,230,118,0.15); color: var(--color-green); }
.pue-main.status-warning .pue-tag { background: rgba(255,193,7,0.15); color: var(--color-yellow); }
.pue-main.status-alarm .pue-tag { background: rgba(255,61,79,0.15); color: var(--color-red); }
.pue-details {
  display: flex;
  width: 100%;
}
.pue-details > * { flex: 1; }
.pue-details > * + * { margin-left: 12px; }
.pue-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 6px 8px;
  background: var(--bg-widget);
  border-radius: var(--radius-sm);
}
.pue-item-label {
  font-size: 12px;
  color: var(--text-muted);
  margin-bottom: 2px;
}
.pue-item-val {
  font-family: var(--font-digital);
  font-size: 16px;
  font-weight: 600;
  color: var(--text-accent);
}
.pue-item-val small {
  font-size: 11px;
  color: var(--text-muted);
  font-weight: normal;
}

/* Loading */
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
}
.loading-overlay > * + * { margin-top: 12px; }
.loading-spinner {
  width: 40px;
  height: 40px;
  border: 3px solid rgba(0, 180, 255, 0.2);
  border-top-color: var(--color-cyan);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>
