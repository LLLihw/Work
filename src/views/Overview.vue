<script setup>
import { ref, onMounted, onUnmounted, watch } from 'vue'
import { fetchOverview, fetchActiveAlarms } from '../api'
import { useRefreshInterval } from '../composables/useRefresh'
import MetricCard from '../components/MetricCard.vue'
import StatusBadge from '../components/StatusBadge.vue'
import GaugePanel from '../components/GaugePanel.vue'
import AlarmList from '../components/AlarmList.vue'
import TrendChart from '../components/TrendChart.vue'
import FloorPlan from '../components/FloorPlan.vue'

const overview = ref(null)
const alarms = ref([])
const loading = ref(true)
let refreshTimer

const { interval } = useRefreshInterval()

async function loadData() {
  try {
    const [ov, al] = await Promise.all([
      fetchOverview(),
      fetchActiveAlarms()
    ])
    overview.value = ov
    alarms.value = al
  } catch (e) {
    console.error('加载总览数据失败:', e)
  } finally {
    loading.value = false
  }
}

function startRefresh() {
  clearInterval(refreshTimer)
  loadData()
  refreshTimer = setInterval(loadData, interval.value)
}

onMounted(startRefresh)
onUnmounted(() => clearInterval(refreshTimer))
watch(interval, startRefresh)

const STATUS_LABELS = { normal: '系统正常', warning: '系统告警', alarm: '系统故障' }
</script>

<template>
  <div class="page-container">
    <!-- 整体加载遮罩 -->
    <div v-if="loading" class="loading-overlay">
      <div class="loading-spinner"></div>
      <span>数据加载中...</span>
    </div>

    <template v-if="overview">
      <!-- 顶部状态栏 -->
      <div class="status-bar">
        <StatusBadge :status="overview.systemStatus" size="large" :text="STATUS_LABELS[overview.systemStatus]" />
        <div class="quick-stats">
          <div class="qs-item">
            <span class="qs-label">设备总数</span>
            <span class="qs-value">{{ overview.deviceStats.total }}</span>
          </div>
          <div class="qs-item">
            <span class="qs-label">在线</span>
            <span class="qs-value status-normal">{{ overview.deviceStats.online }}</span>
          </div>
          <div class="qs-item">
            <span class="qs-label">离线</span>
            <span class="qs-value status-offline">{{ overview.deviceStats.offline }}</span>
          </div>
          <div class="qs-item">
            <span class="qs-label">告警</span>
            <span class="qs-value status-alarm blink">{{ overview.deviceStats.alarm }}</span>
          </div>
        </div>
        <div class="status-right"></div>
      </div>

      <!-- 主体三栏 -->
      <div class="page-grid overview-grid">
        <!-- 左栏 -->
        <div class="left-col">
          <div class="panel panel-decorated">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">总功耗</div>
            <div class="flex-center" style="padding:8px 0">
              <GaugePanel
                :value="overview.totalPower"
                :max="overview.totalRatedPower"
                :label="'实时功率 (kW)'"
                unit="kW"
                :size="150"
              />
            </div>
            <div class="data-row">
              <span class="data-label">额定功率</span>
              <span class="data-value">{{ overview.totalRatedPower }} kW</span>
            </div>
            <div class="data-row">
              <span class="data-label">负载率</span>
              <span class="data-value">{{ ((overview.totalPower / overview.totalRatedPower) * 100).toFixed(1) }}%</span>
            </div>
          </div>

          <div class="panel panel-decorated" style="flex:1">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">UPS 电源状态</div>
            <div class="ups-summary">
              <div class="ups-status-row">
                <span class="data-label">运行模式</span>
                <StatusBadge :status="overview.upsSummary.status" />
              </div>
              <div class="data-row">
                <span class="data-label">负载率</span>
                <span class="data-value">{{ overview.upsSummary.loadPercent }}%</span>
              </div>
              <div class="data-row">
                <span class="data-label">电池剩余</span>
                <span class="data-value">{{ overview.upsSummary.batteryRemaining }}%</span>
              </div>
              <div class="data-row">
                <span class="data-label">输出功率</span>
                <span class="data-value">{{ overview.upsSummary.outputPower }} kW</span>
              </div>
            </div>
          </div>

          <div class="panel panel-decorated">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">环境概览</div>
            <div class="env-overview">
              <div class="env-row">
                <div class="env-item">
                  <span class="env-label">平均温度</span>
                  <span class="value-medium">{{ overview.avgTemperature }}<span class="value-unit">°C</span></span>
                </div>
                <div class="env-item">
                  <span class="env-label">平均湿度</span>
                  <span class="value-medium">{{ overview.avgHumidity }}<span class="value-unit">%RH</span></span>
                </div>
              </div>
              <div class="data-row">
                <span class="data-label">最高温</span>
                <span class="data-value status-warning">{{ overview.maxTemperature.value }}°C</span>
              </div>
              <div class="data-row">
                <span class="data-label">位置</span>
                <span class="data-value">{{ overview.maxTemperature.location }}</span>
              </div>
              <div class="data-row">
                <span class="data-label">最低温</span>
                <span class="data-value">{{ overview.minTemperature.value }}°C</span>
              </div>
              <div class="data-row">
                <span class="data-label">位置</span>
                <span class="data-value">{{ overview.minTemperature.location }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 中栏 -->
        <div class="center-col">
          <div class="panel panel-decorated" style="flex:1">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">机房区域总览</div>
            <FloorPlan :areas="overview.areas" />
          </div>

          <div class="panel panel-decorated">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">24h 功率趋势</div>
            <TrendChart
              :seriesList="[
                { name: '总功率', data: overview.powerTrend24h.total, color: '#ff6b6b' },
                { name: 'IT功率', data: overview.powerTrend24h.it, color: '#5dade2' },
                { name: '空调功率', data: overview.powerTrend24h.ac, color: '#00e676' }
              ]"
              unit="kW"
              height="180px"
              :showLegend="true"
              :min="0"
            />
          </div>

          <div class="panel panel-decorated">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">24h 告警趋势</div>
            <TrendChart
              :data="overview.alarmTrend24h.map(d => ({ time: `${d.hour}:00`, value: d.critical + d.major + d.minor }))"
              type="bar"
              color="#ff3d4f"
              unit="次"
              :showArea="false"
              height="140px"
            />
          </div>
        </div>

        <!-- 右栏 -->
        <div class="right-col">
          <div class="panel panel-decorated" style="flex:1">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">实时告警</div>
            <AlarmList :alarms="alarms" :maxItems="6" />
          </div>

          <div class="panel panel-decorated">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">设备在线率</div>
            <div class="flex-center" style="padding:8px 0">
              <GaugePanel
                :value="overview.deviceStats.online"
                :max="overview.deviceStats.total"
                label="在线率"
                unit="台"
                :size="120"
              />
            </div>
            <div class="data-row">
              <span class="data-label">在线率</span>
              <span class="data-value">{{ ((overview.deviceStats.online / overview.deviceStats.total) * 100).toFixed(1) }}%</span>
            </div>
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
  gap: 10px;
  min-height: 0;
  overflow-y: auto;
}
.center-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
}

/* 顶部状态栏 */
.status-bar {
  display: flex;
  align-items: center;
  gap: 20px;
  padding: 8px 16px;
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  flex-shrink: 0;
}
.quick-stats {
  display: flex;
  gap: 16px;
  margin-left: 20px;
}
.qs-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}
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
.status-time-label {
  font-size: 13px;
  color: var(--text-muted);
}

/* UPS */
.ups-summary {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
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
  gap: 4px;
}
.env-row {
  display: flex;
  gap: 16px;
  margin-bottom: 8px;
}
.env-item {
  flex: 1;
  text-align: center;
}
.env-label {
  font-size: 13px;
  color: var(--text-muted);
  display: block;
  margin-bottom: 6px;
}

/* Loading */
.loading-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  z-index: 100;
  background: rgba(8, 13, 24, 0.8);
  color: var(--text-secondary);
}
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
