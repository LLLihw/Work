<script setup>
import { ref, onMounted, onUnmounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { fetchColdAisle } from '../api'
import { useRefreshInterval } from '../composables/useRefresh'
import StatusBadge from '../components/StatusBadge.vue'
import MetricCard from '../components/MetricCard.vue'
import GaugePanel from '../components/GaugePanel.vue'
import AlarmList from '../components/AlarmList.vue'
import SensorRow from '../components/SensorRow.vue'
import TrendChart from '../components/TrendChart.vue'

const props = defineProps({
  aisleId: { type: Number, required: true }
})

const router = useRouter()
const data = ref(null)
const loading = ref(true)
let refreshTimer

const { interval } = useRefreshInterval()

async function loadData() {
  try {
    data.value = await fetchColdAisle(props.aisleId)
  } catch (e) {
    console.error('加载冷通道数据失败:', e)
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

watch(() => props.aisleId, () => {
  loading.value = true
  loadData()
})

const MODE_LABELS = {
  cooling: '制冷',
  heating: '制热',
  dehumidify: '除湿',
  fan: '送风'
}
const MODE_COLORS = {
  cooling: '#5dade2',
  heating: '#ff9800',
  dehumidify: '#00d4ff',
  fan: '#00e676'
}
</script>

<template>
  <div class="page-container">
    <div v-if="loading" class="loading-overlay">
      <div class="loading-spinner"></div>
      <span>加载中...</span>
    </div>

    <template v-if="data">
      <!-- 顶部信息栏 -->
      <div class="status-bar">
        <button class="back-btn" @click="router.push('/')">← 返回总览</button>
        <span class="aisle-title">{{ data.name }}</span>
        <StatusBadge :status="data.status" size="large" />
      </div>

      <div class="page-grid cold-grid">
        <!-- 左栏：温湿度传感器 + 热力图 + 环境安全 -->
        <div class="left-col">
          <div class="panel panel-decorated" style="flex:1">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">温湿度传感器</div>
            <div class="sensor-grid">
              <SensorRow
                v-for="s in data.sensors.temperature"
                :key="s.id"
                :sensor="s"
                showTemp
                showHumidity
              />
            </div>
            <div class="temp-stats">
              <span class="text-sm text-muted">
                最高: {{ Math.max(...data.sensors.temperature.map(s => s.temperature)).toFixed(1) }}°C
              </span>
              <span class="text-sm text-muted">
                最低: {{ Math.min(...data.sensors.temperature.map(s => s.temperature)).toFixed(1) }}°C
              </span>
              <span class="text-sm text-muted">
                平均: {{ (data.sensors.temperature.reduce((a,s) => a + s.temperature, 0) / data.sensors.temperature.length).toFixed(1) }}°C
              </span>
            </div>
          </div>

          <div class="panel panel-decorated">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">温度场分布</div>
            <div class="heat-grid">
              <div
                v-for="s in data.sensors.temperature"
                :key="'h'+s.id"
                :class="['heat-cell', s.temperature > 27 ? 'hot' : s.temperature > 25 ? 'warm' : 'cool']"
                :title="`${s.name}: ${s.temperature}°C`"
              >
                <span class="heat-temp">{{ s.temperature }}°</span>
              </div>
            </div>
          </div>

          <div class="panel panel-decorated">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">环境安全传感器</div>
            <div class="sensor-section">
              <div class="sensor-subtitle">烟雾探测器</div>
              <SensorRow
                v-for="s in data.sensors.smoke"
                :key="s.id"
                :sensor="s"
                :showTemp="false"
                showValue
              />
            </div>
            <div class="sensor-section">
              <div class="sensor-subtitle">水侵检测</div>
              <SensorRow
                v-for="s in data.sensors.water"
                :key="s.id"
                :sensor="s"
                :showTemp="false"
                showValue
              />
            </div>
          </div>
        </div>

        <!-- 中栏：精密空调阵列 -->
        <div class="center-col">
          <div class="panel panel-decorated" style="flex:1">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">
              精密空调组
              <span class="ac-count">共 {{ data.acs.length }} 台</span>
            </div>
            <div class="ac-grid" :class="`ac-cols-${Math.min(data.acs.length, 3)}`">
              <div
                v-for="ac in data.acs"
                :key="ac.id"
                :class="['ac-card', `ac-${ac.powerStatus}`]"
              >
                <!-- 顶部：名称 + 开关机状态 -->
                <div class="ac-card-header">
                  <span class="ac-name">{{ ac.name }}</span>
                  <span :class="['ac-power-tag', ac.powerStatus === 'on' ? 'on' : 'off']">
                    {{ ac.powerStatus === 'on' ? '运行' : '关机' }}
                  </span>
                </div>

                <!-- 空调模式 -->
                <div class="ac-mode-row">
                  <span class="ac-mode-label">工作模式</span>
                  <span class="ac-mode-value" :style="{ color: MODE_COLORS[ac.mode] || '#fff' }">
                    {{ MODE_LABELS[ac.mode] || ac.mode }}
                  </span>
                </div>

                <!-- 系统状态 -->
                <div class="ac-sys-row">
                  <span class="ac-mode-label">系统状态</span>
                  <StatusBadge :status="ac.systemStatus" size="small" />
                </div>

                <!-- 运行参数 -->
                <div class="ac-params">
                  <div class="ac-param">
                    <span class="ac-param-label">送风</span>
                    <span class="ac-param-val">{{ ac.supplyTemp }}°C</span>
                  </div>
                  <div class="ac-param">
                    <span class="ac-param-label">回风</span>
                    <span class="ac-param-val">{{ ac.returnTemp }}°C</span>
                  </div>
                  <div class="ac-param">
                    <span class="ac-param-label">湿度</span>
                    <span class="ac-param-val">{{ ac.supplyHumidity }}%</span>
                  </div>
                  <div class="ac-param">
                    <span class="ac-param-label">风机</span>
                    <span class="ac-param-val">{{ ac.fanSpeed }}%</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 24h 温湿度趋势（固定高度） -->
          <div class="panel panel-decorated">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">24h 温湿度趋势</div>
            <TrendChart
              :data="data.temperatureTrend24h"
              :secondaryData="data.humidityTrend24h"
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
          </div>
        </div>

        <!-- 右栏：精密配电柜 + 趋势 + 统计 -->
        <div class="right-col">
          <!-- 精密配电柜 -->
          <div class="panel panel-decorated">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">精密配电柜 — {{ data.precisionPdu.name }}</div>
            <div class="pdu-branches">
              <div
                v-for="br in data.precisionPdu.branches"
                :key="br.id"
                class="branch-row"
              >
                <span class="branch-name">{{ br.name }}</span>
                <span class="branch-current">{{ br.current }}<span class="unit">A</span></span>
                <span class="branch-power">{{ br.power }}<span class="unit">kW</span></span>
                <span class="branch-pf">PF {{ br.powerFactor }}</span>
                <StatusBadge :status="br.status" size="small" :showText="false" />
              </div>
            </div>
          </div>

          <!-- 空调运行统计 -->
          <div class="panel panel-decorated">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">空调运行统计</div>
            <div class="ac-stats">
              <div class="ac-stat-item">
                <span class="ac-stat-label">运行中</span>
                <span class="value-medium status-normal">
                  {{ data.acs.filter(a => a.powerStatus === 'on').length }}
                </span>
              </div>
              <div class="ac-stat-item">
                <span class="ac-stat-label">关机</span>
                <span class="value-medium status-offline">
                  {{ data.acs.filter(a => a.powerStatus === 'off').length }}
                </span>
              </div>
              <div class="ac-stat-item">
                <span class="ac-stat-label">总送风均温</span>
                <span class="value-medium">
                  {{ (data.acs.reduce((s,a) => s + a.supplyTemp, 0) / data.acs.length).toFixed(1) }}°C
                </span>
              </div>
              <div class="ac-stat-item">
                <span class="ac-stat-label">总回风均温</span>
                <span class="value-medium">
                  {{ (data.acs.reduce((s,a) => s + a.returnTemp, 0) / data.acs.length).toFixed(1) }}°C
                </span>
              </div>
            </div>
          </div>

          <!-- 通道告警 -->
          <div class="panel panel-decorated">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">通道告警</div>
            <AlarmList :alarms="data.alarms" :maxItems="4" />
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

.left-col, .center-col, .right-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-height: 0;
  overflow-y: auto;
}

.status-bar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 10px 20px;
  background: var(--bg-panel);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  flex-shrink: 0;
}
.back-btn {
  background: transparent;
  border: 1px solid var(--border-color);
  color: var(--text-accent);
  padding: 6px 16px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-family: var(--font-body);
  font-size: 15px;
  transition: all var(--transition-fast);
}
.back-btn:hover {
  border-color: var(--border-glow);
  background: rgba(0,180,255,0.1);
}
.aisle-title {
  font-size: 22px;
  font-weight: 600;
  color: var(--text-primary);
  letter-spacing: 4px;
}
.status-time-label {
  font-size: 13px;
  color: var(--text-muted);
}

/* 传感器网格 */
.sensor-grid {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-height: 320px;
  overflow-y: auto;
}
.temp-stats {
  display: flex;
  gap: 14px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid rgba(0,150,255,0.1);
}

/* 热力图 */
.heat-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}
.heat-cell {
  padding: 10px 4px;
  text-align: center;
  border-radius: var(--radius-sm);
  font-family: var(--font-digital);
  font-size: 14px;
  transition: all var(--transition-fast);
}
.heat-cell.cool {
  background: rgba(0, 180, 255, 0.15);
  color: #5dade2;
}
.heat-cell.warm {
  background: rgba(255, 152, 0, 0.2);
  color: #ff9800;
}
.heat-cell.hot {
  background: rgba(255, 61, 79, 0.25);
  color: #ff3d4f;
  animation: blink 1.5s ease-in-out infinite;
}

/* 传感器子区域 */
.sensor-section {
  margin-bottom: 10px;
}
.sensor-subtitle {
  font-size: 13px;
  color: var(--text-muted);
  margin-bottom: 6px;
  padding-left: 4px;
}

/* --- 精密空调卡片网格 --- */
.ac-count {
  font-size: 14px;
  color: var(--text-muted);
  font-weight: normal;
  letter-spacing: 1px;
  margin-left: auto;
}
.ac-grid {
  display: grid;
  gap: 10px;
  max-height: 420px;
  overflow-y: auto;
}
.ac-cols-1 { grid-template-columns: 1fr; }
.ac-cols-2 { grid-template-columns: repeat(2, 1fr); }
.ac-cols-3 { grid-template-columns: repeat(2, 1fr); }

.ac-card {
  background: var(--bg-widget);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  transition: all var(--transition-fast);
}
.ac-card:hover {
  border-color: var(--border-glow);
}
.ac-card.ac-on {
  border-left: 3px solid var(--color-green);
}
.ac-card.ac-off {
  border-left: 3px solid var(--status-offline);
  opacity: 0.65;
}

.ac-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.ac-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}
.ac-power-tag {
  font-size: 12px;
  padding: 2px 10px;
  border-radius: 10px;
  font-weight: 600;
}
.ac-power-tag.on {
  background: rgba(0, 230, 118, 0.15);
  color: var(--color-green);
}
.ac-power-tag.off {
  background: rgba(102, 102, 102, 0.2);
  color: #888;
}

.ac-mode-row, .ac-sys-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.ac-mode-label {
  font-size: 13px;
  color: var(--text-muted);
}
.ac-mode-value {
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 1px;
}

.ac-params {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6px;
  padding-top: 6px;
  border-top: 1px solid rgba(0,150,255,0.1);
}
.ac-param {
  text-align: center;
}
.ac-param-label {
  font-size: 11px;
  color: var(--text-muted);
  display: block;
  margin-bottom: 2px;
}
.ac-param-val {
  font-family: var(--font-digital);
  font-size: 15px;
  color: var(--text-accent);
  font-weight: 600;
}

/* --- 空调统计 --- */
.ac-stats {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
.ac-stat-item {
  text-align: center;
  background: var(--bg-widget);
  border-radius: var(--radius-sm);
  padding: 10px 8px;
}
.ac-stat-label {
  font-size: 13px;
  color: var(--text-muted);
  display: block;
  margin-bottom: 4px;
}

/* PDU支路 */
.pdu-branches {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.branch-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 7px 10px;
  background: var(--bg-widget);
  border-radius: var(--radius-sm);
}
.branch-name {
  font-size: 14px;
  color: var(--text-secondary);
  width: 55px;
}
.branch-current, .branch-power {
  font-family: var(--font-digital);
  font-size: 16px;
  color: var(--text-accent);
  font-weight: 600;
  width: 65px;
  text-align: right;
}
.branch-current .unit, .branch-power .unit {
  font-size: 11px;
  color: var(--text-muted);
  margin-left: 2px;
}
.branch-pf {
  font-family: var(--font-digital);
  font-size: 13px;
  color: var(--text-secondary);
  width: 55px;
  text-align: right;
}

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
  font-size: 16px;
}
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
