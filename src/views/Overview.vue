<script setup>
import { computed } from 'vue'
import { usePageData } from '../composables/usePageData'
import DynamicWidget from '../components/DynamicWidget.vue'
import StatusBadge from '../components/StatusBadge.vue'
import FloorPlan from '../components/FloorPlan.vue'
import TrendChart from '../components/TrendChart.vue'

const { sections, zones, page, loading, alarmData } = usePageData('overview')

// 各区域设备默认值（API 无数据时兜底）
const AREA_DEFAULTS = {
  '冷通道1': { online: 32, offline: 0, alarm: 0 },
  '冷通道2': { online: 32, offline: 0, alarm: 0 },
  '冷通道3': { online: 32, offline: 0, alarm: 0 },
  '配电室':  { online: 7,  offline: 0, alarm: 0 },
}

// 设备统计（聚合4个区域：冷通道1/2/3 + 配电室）
const deviceStats = computed(() => {
  const floorSec = sections.value.find(s => s.code === 'floor-plan')
  let online = 0, offline = 0, alarm = 0
  if (floorSec) {
    for (const b of floorSec.bindings) {
      const def = AREA_DEFAULTS[b.label] || { online: 0, offline: 0, alarm: 0 }
      const on = Number(b._onlineValue)
      const off = Number(b._offlineValue)
      const al = Number(b._alarmCountValue)
      online += isNaN(on) ? def.online : on
      offline += isNaN(off) ? def.offline : off
      alarm += isNaN(al) ? def.alarm : al
    }
  }
  const total = online + offline
  return { total, online, offline, alarm }
})

// 系统状态（右侧告警设备个数 > 1 才显示告警）
const systemStatus = computed(() => {
  if (deviceStats.value.alarm > 1) return 'alarm'
  return 'normal'
})

const STATUS_LABELS = { normal: '正常', alarm: '告警' }

// FloorPlan 区域数据（双传感器取最高温度、最高湿度，单传感器直接用）
const floorAreas = computed(() => {
  const sec = sections.value.find(s => s.code === 'floor-plan')
  if (!sec) return []
  return (sec.bindings || []).map((b, i) => {
    const isPowerRoom = (b.config && b.config.type) === 'power-room' || b.label === '配电室'
    const def = AREA_DEFAULTS[b.label] || { online: 0, offline: 0, alarm: 0 }

    // 温度（配电室不展示）
    const t1 = !isPowerRoom && b._tempValue != null ? Number(b._tempValue) : NaN
    const t2 = !isPowerRoom && b._temp2Value != null ? Number(b._temp2Value) : NaN
    const temp = isPowerRoom ? null
      : isNaN(t1) && isNaN(t2) ? '--'
      : isNaN(t2) ? t1.toFixed(2)
      : isNaN(t1) ? t2.toFixed(2)
      : Math.max(t1, t2).toFixed(2)

    // 湿度（配电室不展示）
    const h1 = !isPowerRoom && b._humiValue != null ? Number(b._humiValue) : NaN
    const h2 = !isPowerRoom && b._humi2Value != null ? Number(b._humi2Value) : NaN
    const humidity = isPowerRoom ? null
      : isNaN(h1) && isNaN(h2) ? '--'
      : isNaN(h2) ? h1.toFixed(2)
      : isNaN(h1) ? h2.toFixed(2)
      : ((h1 + h2) / 2).toFixed(2)

    // 设备台数：在线+离线，API 无数据兜底
    const on = Number(b._onlineValue)
    const off = Number(b._offlineValue)
    const onlineVal = isNaN(on) ? def.online : on
    const offlineVal = isNaN(off) ? def.offline : off
    const deviceCount = onlineVal + offlineVal

    return {
      id: i + 1,
      name: b.label || '',
      type: (b.config && b.config.type) || (i < 3 ? 'cold-aisle' : 'power-room'),
      status: b._status || 'normal',
      temp,
      humidity,
      deviceCount,
      alarmCount: Number(b._alarmCountValue) || 0,
    }
  })
})

// 查找 section 的辅助函数
function findSection(code) {
  return sections.value.find(s => s.code === code)
}

// UPS 聚合数据：负载率取最大值、电池剩余取最小值、输出功率累加三相
const upsAggregated = computed(() => {
  const sec = findSection('ups-status')
  if (!sec) return { load: '--', battery: '--', power: '--' }

  const loadB = sec.bindings.find(b => b.label === '负载率')
  const batB = sec.bindings.find(b => b.label === '电池剩余')
  const powerB = sec.bindings.find(b => b.label === '输出功率')

  // 负载率：3台UPS × 3相 = 9个点，取最大值
  let maxLoad = 0, hasLoad = false
  if (loadB) {
    for (const u of [1, 2, 3]) {
      for (const ph of ['A', 'B', 'C']) {
        const v = Number(loadB['_ups' + u + ph + 'LoadValue'])
        if (!isNaN(v)) { maxLoad = Math.max(maxLoad, v); hasLoad = true }
      }
    }
  }

  // 电池剩余：3台UPS，取最小值
  let minBat = 100, hasBat = false
  if (batB) {
    for (const u of [1, 2, 3]) {
      const v = Number(batB['_ups' + u + 'BatValue'])
      if (!isNaN(v)) { minBat = Math.min(minBat, v); hasBat = true }
    }
  }

  // 输出功率：3台UPS × 3相 = 9个点，累加
  let totalPower = 0, hasPower = false
  if (powerB) {
    for (const u of [1, 2, 3]) {
      for (const ph of ['A', 'B', 'C']) {
        const v = Number(powerB['_ups' + u + ph + 'PwrValue'])
        if (!isNaN(v)) { totalPower += v; hasPower = true }
      }
    }
  }

  return {
    load: hasLoad ? maxLoad.toFixed(2) : '--',
    battery: hasBat ? minBat.toFixed(2) : '--',
    power: hasPower ? totalPower.toFixed(2) : '--',
  }
})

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

// 4台配电柜有功功率之和
const pduTotalPower = computed(() => {
  const sec = findSection('total-power-gauge')
  if (!sec) return 0
  const b = sec.bindings[0]
  if (!b) return 0
  let sum = 0
  for (const u of [1, 2, 3, 4]) {
    const v = Number(b['_pdu' + u + 'PwrValue'])
    if (!isNaN(v)) sum += v
  }
  return sum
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
    return { pue: pueStr, itPower: itPower.toFixed(2), totalPower: totalPower.toFixed(2), status, statusLabel }
  }
  return { pue: '--', itPower: itPower?.toFixed(2) || '--', totalPower: totalPower?.toFixed(2) || '--', status: 'normal', statusLabel: '--' }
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
        <span class="overview-title">动环总览</span>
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
      </div>

      <!-- 主体三栏 -->
      <div class="page-grid overview-grid">
        <!-- 左栏 -->
        <div class="left-col">
          <div v-for="section in zones.left" :key="section.code" class="panel panel-decorated" :style="section.code === 'ups-status' ? { flex: 1 } : {}">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">{{ section.name }}</div>

            <!-- 总功耗：仪表盘 + 数据行（4台配电柜有功功率之和） -->
            <template v-if="section.code === 'total-power-gauge'">
              <div class="flex-center" style="padding:8px 0">
                <DynamicWidget
                  v-for="b in section.bindings"
                  :key="b.xid"
                  :binding="{ ...b, _value: pduTotalPower }"
                  :sectionBindings="section.bindings"
                />
              </div>
              <div class="data-row">
                <span class="data-label">额定功率</span>
                <span class="data-value">{{ (section.bindings[0]?.config?.max || 200) }} kW</span>
              </div>
              <div class="data-row">
                <span class="data-label">负载率</span>
                <span class="data-value">{{ ((pduTotalPower / (section.bindings[0]?.config?.max || 200)) * 100).toFixed(2) }}%</span>
              </div>
            </template>

            <!-- UPS 状态：多指标卡片（聚合3台UPS数据） -->
            <template v-else-if="section.code === 'ups-status'">
              <div class="ups-summary">
                <DynamicWidget
                  v-for="b in section.bindings"
                  :key="b.xid"
                  :binding="{
                    ...b,
                    _value: b.label === '负载率' ? upsAggregated.load
                          : b.label === '电池剩余' ? upsAggregated.battery
                          : b.label === '输出功率' ? upsAggregated.power
                          : b._value
                  }"
                  :sectionBindings="section.bindings"
                />
              </div>
            </template>

            <!-- 环境概览：紧凑内联显示 -->
            <template v-else-if="section.code === 'env-overview'">
              <div class="env-overview">
                <div class="env-row">
                  <div class="env-item">
                    <span class="env-label">最大温度</span>
                    <span class="value-medium">
                      {{ $fmtVal(envData['00020002']?.value, 2, '°C') }}
                    </span>
                  </div>
                  <div class="env-item">
                    <span class="env-label">最大湿度</span>
                    <span class="value-medium">
                      {{ $fmtVal(envData['00020001']?.value, 2, '%') }}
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
               :style="section.code === 'alarm-list' ? { flex: 1 } : {}">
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
              <div class="flex-center" style="padding:2px 0">
                <DynamicWidget
                  v-for="b in section.bindings"
                  :key="b.xid"
                  :binding="{
                    ...b,
                    _value: deviceStats.online,
                    config: { ...b.config, max: deviceStats.total || 1 }
                  }"
                  :sectionBindings="section.bindings"
                />
              </div>
              <div class="data-row">
                <span class="data-label">在线率</span>
                <span class="data-value">{{ deviceStats.total > 0 ? ((deviceStats.online / deviceStats.total) * 100).toFixed(1) : '--' }}%</span>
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
.status-bar > * + * { margin-left: 16px; }
.overview-title {
  font-size: 22px;
  font-weight: 600;
  color: var(--text-primary);
  letter-spacing: 4px;
}
.quick-stats {
  display: flex;
  margin-left: auto;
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
  padding: 8px 0;
}
.env-overview > * + * { margin-top: 10px; }
.env-row {
  display: flex;
  margin-bottom: 8px;
}
.env-row > * + * { margin-left: 20px; }
.env-row > * {
  flex: 1;
}
.env-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 10px 8px;
  background: var(--bg-widget);
  border-radius: var(--radius-sm);
}
.env-item > * + * { margin-top: 6px; }
.env-label {
  font-size: 14px;
  color: var(--text-muted);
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
