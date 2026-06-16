<script setup>
import { ref, onMounted, onUnmounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { fetchPowerRoom } from '../api'
import { useRefreshInterval } from '../composables/useRefresh'
import StatusBadge from '../components/StatusBadge.vue'
import MetricCard from '../components/MetricCard.vue'
import GaugePanel from '../components/GaugePanel.vue'
import AlarmList from '../components/AlarmList.vue'
import SensorRow from '../components/SensorRow.vue'
import TrendChart from '../components/TrendChart.vue'

const router = useRouter()
const data = ref(null)
const loading = ref(true)
let refreshTimer

const { interval } = useRefreshInterval()

async function loadData() {
  try {
    data.value = await fetchPowerRoom()
  } catch (e) {
    console.error('加载配电室数据失败:', e)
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

function phaseLabel(key) {
  return { a: 'A相', b: 'B相', c: 'C相' }[key] || key
}

const MODE_LABELS = { online: '在线模式', battery: '电池模式', bypass: '旁路模式', fault: '故障' }
</script>

<template>
  <div class="page-container">
    <div v-if="loading" class="loading-overlay">
      <div class="loading-spinner"></div>
      <span>加载中...</span>
    </div>

    <template v-if="data">
      <!-- 顶部 -->
      <div class="status-bar">
        <button class="back-btn" @click="router.push('/')">← 返回总览</button>
        <span class="room-title">配电室</span>
        <StatusBadge :status="data.status" size="large" />
      </div>

      <div class="page-grid power-grid">
        <!-- 左栏：3台UPS -->
        <div class="left-col">
          <div
            v-for="ups in data.upsList"
            :key="ups.id"
            :class="['panel panel-decorated', 'ups-card']"
          >
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <!-- 标题行 -->
            <div class="ups-card-header">
              <span class="ups-card-name">{{ ups.name }}</span>
              <StatusBadge :status="ups.status" :text="MODE_LABELS[ups.status] || ups.mode" size="small" />
            </div>

            <!-- 三相负载率 -->
            <div class="ups-load-row">
              <div v-for="(val, key) in ups.loadPercent" :key="key" class="ups-load-item">
                <span class="ups-load-phase">{{ phaseLabel(key) }}</span>
                <div class="ups-load-bar-bg">
                  <div
                    class="ups-load-bar"
                    :style="{ width: val + '%', background: val > 80 ? '#ff3d4f' : val > 60 ? '#ffc107' : '#00d4ff' }"
                  ></div>
                </div>
                <span class="ups-load-val">{{ val }}%</span>
              </div>
            </div>

            <!-- 核心参数网格 -->
            <div class="ups-params">
              <div class="ups-param">
                <span class="ups-param-label">输入电压</span>
                <span class="ups-param-val">{{ ((ups.input.voltage.a + ups.input.voltage.b + ups.input.voltage.c) / 3).toFixed(0) }}V</span>
              </div>
              <div class="ups-param">
                <span class="ups-param-label">输出电压</span>
                <span class="ups-param-val">{{ ((ups.output.voltage.a + ups.output.voltage.b + ups.output.voltage.c) / 3).toFixed(0) }}V</span>
              </div>
              <div class="ups-param">
                <span class="ups-param-label">有功功率</span>
                <span class="ups-param-val">{{ ups.output.activePower }}kW</span>
              </div>
              <div class="ups-param">
                <span class="ups-param-label">视在功率</span>
                <span class="ups-param-val">{{ ups.output.apparentPower }}kVA</span>
              </div>
              <div class="ups-param">
                <span class="ups-param-label">输出PF</span>
                <span class="ups-param-val">{{ ups.output.powerFactor }}</span>
              </div>
              <div class="ups-param">
                <span class="ups-param-label">效率</span>
                <span class="ups-param-val">{{ ups.efficiency }}%</span>
              </div>
              <div class="ups-param">
                <span class="ups-param-label">电池电压</span>
                <span class="ups-param-val">{{ ups.battery.voltage }}V</span>
              </div>
              <div class="ups-param">
                <span class="ups-param-label">电池电流</span>
                <span class="ups-param-val">{{ ups.battery.current > 0 ? '+' : '' }}{{ ups.battery.current }}A</span>
              </div>
              <div class="ups-param">
                <span class="ups-param-label">电池容量</span>
                <span :class="['ups-param-val', ups.battery.capacity < 80 ? 'status-warning' : '']">
                  {{ ups.battery.capacity }}%
                </span>
              </div>
              <div class="ups-param">
                <span class="ups-param-label">后备时间</span>
                <span class="ups-param-val">{{ ups.battery.remainingMinutes }}min</span>
              </div>
              <div class="ups-param">
                <span class="ups-param-label">电池温度</span>
                <span class="ups-param-val">{{ ups.battery.temperature }}°C</span>
              </div>
              <div class="ups-param">
                <span class="ups-param-label">机内温度</span>
                <span :class="['ups-param-val', ups.temperature > 33 ? 'status-warning' : '']">
                  {{ ups.temperature }}°C
                </span>
              </div>
            </div>

            <!-- 频率 / 旁路 -->
            <div class="ups-freq-row">
              <span class="text-sm">输入 {{ ups.input.frequency }}Hz</span>
              <span class="text-sm">输出 {{ ups.output.frequency }}Hz</span>
              <span v-if="ups.status === 'bypass'" class="text-sm status-warning">旁路 {{ ups.bypass.voltage.a }}V</span>
            </div>
          </div>
        </div>

        <!-- 中栏：4台配电柜 (2x2 网格) -->
        <div class="center-col">
          <div class="pdu-grid">
            <div
              v-for="pdu in data.pduList"
              :key="pdu.id"
              :class="['panel panel-decorated', 'pdu-card']"
            >
              <div class="corner-bl"></div><div class="corner-tr"></div>
              <!-- 标题 -->
              <div class="pdu-card-header">
                <span class="pdu-card-name">{{ pdu.name }}</span>
                <StatusBadge :status="pdu.status" size="small" :showText="false" />
              </div>

              <!-- 进线三相 -->
              <div class="pdu-input-row">
                <div v-for="(val, key) in pdu.input.voltage" :key="'v'+key" class="pdu-phase-tag">
                  {{ phaseLabel(key) }} {{ val }}V
                </div>
              </div>

              <!-- 功率指标 -->
              <div class="pdu-power-cols">
                <div class="pdu-pitem">
                  <span class="pdu-plabel">有功</span>
                  <span class="pdu-pval">{{ pdu.input.activePower }}kW</span>
                </div>
                <div class="pdu-pitem">
                  <span class="pdu-plabel">无功</span>
                  <span class="pdu-pval">{{ pdu.input.reactivePower }}kvar</span>
                </div>
                <div class="pdu-pitem">
                  <span class="pdu-plabel">PF</span>
                  <span class="pdu-pval">{{ pdu.input.powerFactor }}</span>
                </div>
              </div>

              <!-- 支路简表 -->
              <div class="pdu-branch-mini">
                <div
                  v-for="br in pdu.branches.slice(0, 4)"
                  :key="br.id"
                  class="pdu-br-row"
                >
                  <span class="pdu-br-name">{{ br.name }}</span>
                  <span class="pdu-br-cur">{{ br.current }}A</span>
                  <span class="pdu-br-pwr">{{ br.power }}kW</span>
                  <StatusBadge :status="br.status" :showText="false" size="small" />
                </div>
                <div v-if="pdu.branches.length > 4" class="pdu-br-more">
                  ...还有 {{ pdu.branches.length - 4 }} 条支路
                </div>
              </div>
            </div>
          </div>

          <!-- 配电室告警 -->
          <div class="panel panel-decorated">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">配电室告警</div>
            <AlarmList :alarms="data.alarms" :maxItems="4" compact />
          </div>
        </div>

        <!-- 右栏：环境 + 趋势 -->
        <div class="right-col">
          <!-- 配电室环境 -->
          <div class="panel panel-decorated">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">配电室环境</div>
            <div class="env-cards">
              <MetricCard label="温度" :value="data.environment.temperature" unit="°C" size="small"
                :status="data.environment.temperature > 28 ? 'warning' : 'normal'" />
              <MetricCard label="湿度" :value="data.environment.humidity" unit="%RH" size="small" />
            </div>
            <SensorRow :sensor="{ name: '烟雾探测器', status: data.environment.smoke.status, value: data.environment.smoke.value }" :showTemp="false" showValue />
            <SensorRow :sensor="{ name: '水侵传感器', status: data.environment.water.status, value: data.environment.water.value }" :showTemp="false" showValue />
          </div>

          <!-- 趋势 -->
          <div class="panel panel-decorated">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">24h UPS总负载率趋势</div>
            <TrendChart
              :data="data.upsLoadTrend24h"
              color="#ff9800"
              unit="%"
              height="140px"
            />
          </div>

          <div class="panel panel-decorated">
            <div class="corner-bl"></div><div class="corner-tr"></div>
            <div class="panel-title">7天总电量消耗</div>
            <TrendChart
              :data="data.energyTrend7d"
              type="bar"
              color="#00d4ff"
              unit="kWh"
              :showArea="false"
              height="140px"
            />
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
.room-title {
  font-size: 22px;
  font-weight: 600;
  color: var(--text-primary);
  letter-spacing: 4px;
}

/* ============ UPS 卡片 ============ */
.ups-card {
  flex-shrink: 0;
}
.ups-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}
.ups-card-name {
  font-size: 17px;
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: 2px;
}

/* 负载条 */
.ups-load-row {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-bottom: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid rgba(0,150,255,0.1);
}
.ups-load-item {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ups-load-phase {
  font-size: 12px;
  color: var(--text-muted);
  width: 28px;
}
.ups-load-bar-bg {
  flex: 1;
  height: 10px;
  background: rgba(255,255,255,0.05);
  border-radius: 5px;
  overflow: hidden;
}
.ups-load-bar {
  height: 100%;
  border-radius: 5px;
  transition: width 0.6s ease;
}
.ups-load-val {
  font-family: var(--font-digital);
  font-size: 13px;
  color: var(--text-accent);
  width: 36px;
  text-align: right;
}

/* 参数网格 */
.ups-params {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 6px 12px;
  margin-bottom: 8px;
}
.ups-param {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 3px 0;
}
.ups-param-label {
  font-size: 13px;
  color: var(--text-muted);
}
.ups-param-val {
  font-family: var(--font-digital);
  font-size: 15px;
  color: var(--text-accent);
  font-weight: 600;
}
.ups-freq-row {
  display: flex;
  gap: 14px;
  padding-top: 6px;
  border-top: 1px solid rgba(0,150,255,0.08);
}

/* ============ PDU 网格 ============ */
.pdu-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  grid-template-rows: repeat(2, 1fr);
  gap: 10px;
  flex: 1;
  min-height: 0;
}
.pdu-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  overflow: hidden;
}
.pdu-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 6px;
  border-bottom: 1px solid rgba(0,150,255,0.1);
}
.pdu-card-name {
  font-size: 16px;
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: 1px;
}
.pdu-input-row {
  display: flex;
  gap: 6px;
}
.pdu-phase-tag {
  flex: 1;
  text-align: center;
  font-size: 12px;
  font-family: var(--font-digital);
  color: var(--text-accent);
  background: var(--bg-widget);
  padding: 3px 4px;
  border-radius: var(--radius-sm);
}
.pdu-power-cols {
  display: flex;
  gap: 8px;
}
.pdu-pitem {
  flex: 1;
  text-align: center;
  background: var(--bg-widget);
  border-radius: var(--radius-sm);
  padding: 4px;
}
.pdu-plabel {
  font-size: 11px;
  color: var(--text-muted);
  display: block;
}
.pdu-pval {
  font-family: var(--font-digital);
  font-size: 15px;
  color: var(--text-accent);
  font-weight: 600;
}

/* 支路简表 */
.pdu-branch-mini {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  overflow-y: auto;
  min-height: 0;
}
.pdu-br-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 3px 6px;
  background: var(--bg-widget);
  border-radius: 3px;
}
.pdu-br-name {
  font-size: 12px;
  color: var(--text-secondary);
  width: 50px;
}
.pdu-br-cur {
  font-family: var(--font-digital);
  font-size: 13px;
  color: var(--text-accent);
  width: 40px;
  text-align: right;
}
.pdu-br-pwr {
  font-family: var(--font-digital);
  font-size: 12px;
  color: var(--text-secondary);
  width: 45px;
  text-align: right;
}
.pdu-br-more {
  font-size: 11px;
  color: var(--text-muted);
  text-align: center;
  padding: 4px;
}

.env-cards {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
  margin-bottom: 8px;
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
