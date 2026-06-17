<script setup>
import { computed } from 'vue'
import MetricCard from './MetricCard.vue'
import GaugePanel from './GaugePanel.vue'
import SensorRow from './SensorRow.vue'
import TrendChart from './TrendChart.vue'
import StatusBadge from './StatusBadge.vue'
import AlarmList from './AlarmList.vue'

/**
 * 配置驱动的动态组件渲染器
 *
 * 根据 binding.widget 类型，渲染对应的组件，自动从 binding._value
 * 和 binding.config 计算 props。
 */
const props = defineProps({
  binding: { type: Object, required: true },
  alarmData: { type: Array, default: null },  // 告警列表（alarm-list 用）
  sectionBindings: { type: Array, default: null }, // 同区块的其他 binding（关联组件用）
})

// ===== 状态计算 =====
function computeStatus(value, binding) {
  if (value == null) return 'offline'
  const v = typeof value === 'object' ? (value.value ?? v) : value
  if (typeof v !== 'number') return 'normal'
  if (binding.alarmThreshold != null && v >= binding.alarmThreshold) return 'alarm'
  if (binding.warningThreshold != null && v >= binding.warningThreshold) return 'warning'
  return 'normal'
}

// ===== Props 映射 =====

const metricProps = computed(() => {
  const b = props.binding
  return {
    label: b.label || b._label || '',
    value: b._value ?? '--',
    unit: b._unit || b.unit || '',
    status: b._status || computeStatus(b._value, b),
    size: (b.config && b.config.size) || 'default',
  }
})

const gaugeProps = computed(() => {
  const b = props.binding
  const cfg = b.config || {}
  return {
    value: Number(b._value) || 0,
    max: cfg.max || 100,
    label: b.label || '',
    unit: b._unit || b.unit || '',
    size: cfg.size || 120,
    colorStops: cfg.colorStops,
  }
})

const sensorProps = computed(() => {
  const b = props.binding
  const cfg = b.config || {}
  const value = b._value
  // 当 showValue 为 true 且未显式设置 showTemp 时，自动关闭温度显示
  // 避免烟雾、水浸等传感器出现 "正常°C" 的显示
  const showTemp = cfg.showTemp !== undefined ? cfg.showTemp : !cfg.showValue
  const showHumidity = cfg.showHumidity || false
  const showValue = cfg.showValue || false
  return {
    sensor: {
      id: b.xid,
      name: b.label || '',
      temperature: showTemp ? value : undefined,
      humidity: showHumidity ? value : undefined,
      status: b._status || computeStatus(value, b),
      value: showValue ? (value ?? '--') : undefined,
    },
    showTemp,
    showHumidity,
    showValue,
  }
})

const trendProps = computed(() => {
  const b = props.binding
  const cfg = b.config || {}
  return {
    data: (b._history || []).map(p => ({ time: p.time, value: p.value })),
    type: cfg.type || 'line',
    color: b.color || cfg.color || '#00d4ff',
    unit: b._unit || b.unit || cfg.unit || '',
    height: cfg.height || '160px',
    min: cfg.min,
    max: cfg.max,
    showArea: cfg.showArea !== false,
    showLegend: cfg.showLegend !== false,
    secondaryData: b._secondaryHistory
      ? b._secondaryHistory.map(p => ({ time: p.time, value: p.value }))
      : undefined,
    secondaryColor: cfg.secondaryColor,
    secondaryUnit: cfg.secondaryUnit,
    secondaryMin: cfg.secondaryMin,
    secondaryMax: cfg.secondaryMax,
  }
})

const badgeProps = computed(() => {
  const b = props.binding
  return {
    status: b._status || 'normal',
    text: b.label || '',
    showText: true,
    size: (b.config && b.config.size) || 'default',
  }
})

const alarmProps = computed(() => {
  const b = props.binding
  const cfg = b.config || {}
  return {
    alarms: props.alarmData || [],
    maxItems: cfg.maxItems || 6,
    compact: cfg.compact || false,
  }
})

// ===== 复合组件辅助 =====

/** 从同区块 bindings 中按 group 筛选关联项 */
function findGroupBindings(group) {
  if (!props.sectionBindings) return []
  return props.sectionBindings.filter(b => b.group === group)
}

/** 分支行数据 */
const branchRowData = computed(() => {
  const b = props.binding
  const val = b._value
  if (val && typeof val === 'object') {
    return { current: val.current, power: val.power, pf: val.pf }
  }
  return { current: '--', power: '--', pf: '--' }
})

/** AC 运行模式推导 */
function acModeLabel(b) {
  if (b._value === 0) return '关机'
  const s = Number(b._supplyTempValue)
  const r = Number(b._returnTempValue)
  if (isNaN(s) || isNaN(r)) return '运行'
  if (s < r - 2) return '制冷'
  if (s > r + 2) return '制热'
  if (s < r) return '除湿'
  return '送风'
}
function acModeClass(b) {
  const m = acModeLabel(b)
  return { '制冷': 'cooling', '制热': 'heating', '除湿': 'dehumidify', '送风': 'fan', '关机': 'off', '运行': '' }[m] || ''
}
</script>

<template>
  <!-- metric-card -->
  <MetricCard v-if="binding.widget === 'metric-card'" v-bind="metricProps" />

  <!-- gauge-panel -->
  <GaugePanel v-else-if="binding.widget === 'gauge-panel'" v-bind="gaugeProps" />

  <!-- sensor-row -->
  <SensorRow v-else-if="binding.widget === 'sensor-row'" v-bind="sensorProps" />

  <!-- trend-chart (单系列) -->
  <TrendChart v-else-if="binding.widget === 'trend-chart'" v-bind="trendProps" />

  <!-- status-badge -->
  <StatusBadge v-else-if="binding.widget === 'status-badge'" v-bind="badgeProps" />

  <!-- alarm-list -->
  <AlarmList v-else-if="binding.widget === 'alarm-list'" v-bind="alarmProps" />

  <!-- area-status: 用于 FloorPlan 区域卡片的简化状态标记 -->
  <StatusBadge v-else-if="binding.widget === 'area-status'"
    :status="binding._status || 'normal'"
    :text="binding.label"
    showText
    size="small"
  />

  <!-- branch-row: 精密配电柜支路 -->
  <div v-else-if="binding.widget === 'branch-row'" class="branch-row-dyn">
    <span class="br-name">{{ binding.label }}</span>
    <span class="br-current">{{ branchRowData.current }}<span class="br-unit">A</span></span>
    <span class="br-power">{{ branchRowData.power }}<span class="br-unit">kW</span></span>
    <span class="br-pf">PF {{ branchRowData.pf }}</span>
    <StatusBadge :status="binding._status || 'normal'" :showText="false" size="small" />
  </div>

  <!-- heat-map: 温度场分布 -->
  <div v-else-if="binding.widget === 'heat-map'" class="heat-map-dyn">
    <div
      v-for="sib in (sectionBindings || []).filter(b => b.widget === 'sensor-row')"
      :key="sib.xid"
      :class="['hm-cell', (sib._value || 0) > 27 ? 'hot' : (sib._value || 0) > 25 ? 'warm' : 'cool']"
      :title="`${sib.label}: ${sib._value}°C`"
    >
      {{ sib._value || '--' }}°
    </div>
  </div>

  <!-- ac-stats: 空调统计 -->
  <div v-else-if="binding.widget === 'ac-stats'" class="ac-stats-dyn">
    <div class="as-item">
      <span class="as-label">运行中</span>
      <span class="as-val status-normal">
        {{ (sectionBindings || []).filter(b => b.widget === 'ac-card' && b._status !== 'offline').length }}
      </span>
    </div>
    <div class="as-item">
      <span class="as-label">关机</span>
      <span class="as-val status-offline">
        {{ (sectionBindings || []).filter(b => b.widget === 'ac-card' && b._status === 'offline').length }}
      </span>
    </div>
  </div>

  <!-- ac-card: 精密空调卡片 -->
  <div v-else-if="binding.widget === 'ac-card'" :class="['ac-card-dyn', binding._value === 0 ? 'off' : 'on']">
    <div class="ac-card-hd">
      <span class="ac-name">{{ binding.label }}</span>
      <div class="ac-hd-right">
        <span :class="['ac-mode-tag', acModeClass(binding)]">{{ acModeLabel(binding) }}</span>
        <span :class="['ac-power-tag', binding._value === 0 ? 'off' : 'on']">
          {{ binding._value === 0 ? '关机' : '运行' }}
        </span>
      </div>
    </div>
    <div class="ac-mode-row-dyn">
      <span class="ac-mode-label">系统状态</span>
      <StatusBadge :status="binding._status || 'normal'" size="small" />
    </div>
    <div class="ac-params-dyn">
      <div class="ac-pitem"><span class="ac-plabel">设定温度</span><span class="ac-pval">{{ binding._supplyTempValue != null ? binding._supplyTempValue + '°C' : '--' }}</span></div>
      <div class="ac-pitem"><span class="ac-plabel">回风温度</span><span class="ac-pval">{{ binding._returnTempValue != null ? binding._returnTempValue + '°C' : '--' }}</span></div>
      <div class="ac-pitem"><span class="ac-plabel">设定湿度</span><span class="ac-pval">{{ binding._supplyHumiValue != null ? binding._supplyHumiValue + '%' : '--' }}</span></div>
      <div class="ac-pitem"><span class="ac-plabel">回风湿度</span><span class="ac-pval">{{ binding._returnHumiValue != null ? binding._returnHumiValue + '%' : '--' }}</span></div>
    </div>
  </div>

  <!-- ups-card: UPS卡片（含三相负载率 + 电参网格） -->
  <div v-else-if="binding.widget === 'ups-card'" :class="['ups-card-dyn panel panel-decorated']">
    <div class="corner-bl"></div><div class="corner-tr"></div>
    <div class="ups-card-hd">
      <span class="ups-name">{{ binding.label }}</span>
      <StatusBadge :status="binding._status || 'normal'" :text="binding._mode || '在线模式'" size="small" />
    </div>
    <!-- 三相负载率 -->
    <div class="ups-load-row">
      <div v-for="ph in ['a','b','c']" :key="ph" class="ups-load-item">
        <span class="ups-phase">{{ {a:'A相',b:'B相',c:'C相'}[ph] }}</span>
        <div class="ups-load-bar-bg">
          <div class="ups-load-bar" :style="{
            width: (binding._phases && binding._phases[ph]) ? binding._phases[ph] + '%' : '0%',
            background: (binding._phases && binding._phases[ph] > 80) ? '#ff3d4f' : (binding._phases && binding._phases[ph] > 60) ? '#ffc107' : '#00d4ff'
          }"></div>
        </div>
        <span class="ups-load-val">{{ (binding._phases && binding._phases[ph]) || 0 }}%</span>
      </div>
    </div>
    <!-- 参数网格 -->
    <div class="ups-params-dyn">
      <div class="up-item"><span class="up-label">输入电压</span><span class="up-val">{{ binding._inputV || '--' }}V</span></div>
      <div class="up-item"><span class="up-label">输出电压</span><span class="up-val">{{ binding._outputV || '--' }}V</span></div>
      <div class="up-item"><span class="up-label">有功功率</span><span class="up-val">{{ binding._activePower || '--' }}kW</span></div>
      <div class="up-item"><span class="up-label">视在功率</span><span class="up-val">{{ binding._apparentPower || '--' }}kVA</span></div>
      <div class="up-item"><span class="up-label">输出PF</span><span class="up-val">{{ binding._pf || '--' }}</span></div>
      <div class="up-item"><span class="up-label">效率</span><span class="up-val">{{ binding._efficiency || '--' }}%</span></div>
      <div class="up-item"><span class="up-label">电池电压</span><span class="up-val">{{ binding._batVoltage || '--' }}V</span></div>
      <div class="up-item"><span class="up-label">电池电流</span><span class="up-val">{{ binding._batCurrent || '--' }}A</span></div>
      <div class="up-item"><span class="up-label">电池容量</span><span :class="['up-val', (binding._batCapacity || 100) < 80 ? 'status-warning' : '']">{{ binding._batCapacity || '--' }}%</span></div>
      <div class="up-item"><span class="up-label">后备时间</span><span class="up-val">{{ binding._batRemain || '--' }}min</span></div>
      <div class="up-item"><span class="up-label">电池温度</span><span class="up-val">{{ binding._batTemp || '--' }}°C</span></div>
      <div class="up-item"><span class="up-label">机内温度</span><span :class="['up-val', (binding._envTemp || 0) > 33 ? 'status-warning' : '']">{{ binding._envTemp || '--' }}°C</span></div>
    </div>
  </div>

  <!-- pdu-card: 配电柜卡片 -->
  <div v-else-if="binding.widget === 'pdu-card'" :class="['pdu-card-dyn panel panel-decorated']">
    <div class="corner-bl"></div><div class="corner-tr"></div>
    <div class="pdu-card-hd">
      <span class="pdu-name">{{ binding.label }}</span>
      <StatusBadge :status="binding._status || 'normal'" :showText="false" size="small" />
    </div>
    <div class="pdu-input-row-dyn">
      <span class="pdu-phase-tag">A相 {{ binding._vA || '--' }}V</span>
      <span class="pdu-phase-tag">B相 {{ binding._vB || '--' }}V</span>
      <span class="pdu-phase-tag">C相 {{ binding._vC || '--' }}V</span>
    </div>
    <div class="pdu-power-dyn">
      <div class="pp-item"><span class="pp-label">有功</span><span class="pp-val">{{ binding._activePower || '--' }}kW</span></div>
      <div class="pp-item"><span class="pp-label">无功</span><span class="pp-val">{{ binding._reactivePower || '--' }}kvar</span></div>
      <div class="pp-item"><span class="pp-label">PF</span><span class="pp-val">{{ binding._pf || '--' }}</span></div>
    </div>
    <!-- 支路简表 -->
    <div class="pdu-br-mini">
      <div v-for="(sib, i) in (sectionBindings || []).filter(b => b.widget === 'branch-row' && b.group === binding.group).slice(0, 4)" :key="i" class="pbm-row">
        <span class="pbm-name">{{ sib.label }}</span>
        <span class="pbm-cur">{{ (sib._value && sib._value.current) || '--' }}A</span>
        <span class="pbm-pwr">{{ (sib._value && sib._value.power) || '--' }}kW</span>
      </div>
    </div>
  </div>

  <!-- fallback: 无匹配组件 -->
  <div v-else class="widget-unknown text-sm text-muted">
    ? {{ binding.widget }}
  </div>
</template>

<style scoped>
/* branch-row 动态版 */
.branch-row-dyn {
  display: flex; align-items: center;
  padding: 6px 10px; background: var(--bg-widget); border-radius: var(--radius-sm);
}
.branch-row-dyn > * + * { margin-left: 12px; }
.br-name { font-size: 14px; color: var(--text-secondary); width: 55px; }
.br-current, .br-power { font-family: var(--font-digital); font-size: 16px; color: var(--text-accent); font-weight: 600; width: 65px; text-align: right; }
.br-unit { font-size: 11px; color: var(--text-muted); margin-left: 2px; }
.br-pf { font-family: var(--font-digital); font-size: 13px; color: var(--text-secondary); width: 55px; text-align: right; }

/* heat-map 动态版 */
.heat-map-dyn { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.hm-cell { padding: 10px 4px; text-align: center; border-radius: var(--radius-sm); font-family: var(--font-digital); font-size: 14px; }
.hm-cell.cool { background: rgba(0, 180, 255, 0.15); color: #5dade2; }
.hm-cell.warm { background: rgba(255, 152, 0, 0.2); color: #ff9800; }
.hm-cell.hot { background: rgba(255, 61, 79, 0.25); color: #ff3d4f; animation: blink 1.5s ease-in-out infinite; }

/* ac-stats 动态版 */
.ac-stats-dyn { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
.as-item { text-align: center; background: var(--bg-widget); border-radius: var(--radius-sm); padding: 10px 8px; }
.as-label { font-size: 13px; color: var(--text-muted); display: block; margin-bottom: 4px; }
.as-val { font-family: var(--font-digital); font-size: 20px; font-weight: 600; }

/* ac-card 动态版 */
.ac-card-dyn { background: var(--bg-widget); border: 1px solid var(--border-color); border-radius: var(--radius-md); padding: 14px; display: flex; flex-direction: column; }
.ac-card-dyn > * + * { margin-top: 8px; }
.ac-card-dyn.on { border-left: 3px solid var(--color-green); }
.ac-card-dyn.off { border-left: 3px solid var(--status-offline); opacity: 0.65; }
.ac-card-hd { display: flex; justify-content: space-between; align-items: center; }
.ac-name { font-size: 15px; font-weight: 600; color: var(--text-primary); }
.ac-hd-right { display: flex; align-items: center; }
.ac-hd-right > * + * { margin-left: 6px; }
.ac-mode-tag { font-size: 12px; padding: 2px 8px; border-radius: 10px; font-weight: 600; }
.ac-mode-tag.cooling    { background: rgba(93, 173, 226, 0.2); color: #5dade2; }
.ac-mode-tag.heating    { background: rgba(255, 152, 0, 0.2);  color: #ff9800; }
.ac-mode-tag.dehumidify { background: rgba(0, 212, 255, 0.2);  color: #00d4ff; }
.ac-mode-tag.fan        { background: rgba(0, 230, 118, 0.15); color: #00e676; }
.ac-mode-tag.off        { background: rgba(102, 102, 102, 0.2); color: #888; }
.ac-power-tag { font-size: 12px; padding: 2px 10px; border-radius: 10px; font-weight: 600; }
.ac-power-tag.on { background: rgba(0, 230, 118, 0.15); color: var(--color-green); }
.ac-power-tag.off { background: rgba(102, 102, 102, 0.2); color: #888; }
.ac-mode-row-dyn { display: flex; justify-content: space-between; align-items: center; }
.ac-mode-label { font-size: 13px; color: var(--text-muted); }
.ac-params-dyn { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; padding-top: 6px; border-top: 1px solid rgba(0,150,255,0.1); }
.ac-pitem { text-align: center; }
.ac-plabel { font-size: 11px; color: var(--text-muted); display: block; margin-bottom: 2px; }
.ac-pval { font-family: var(--font-digital); font-size: 15px; color: var(--text-accent); font-weight: 600; }

/* ups-card 动态版 */
.ups-card-dyn { padding: 12px; display: flex; flex-direction: column; flex-shrink: 0; }
.ups-card-dyn > * + * { margin-top: 8px; }
.ups-card-hd { display: flex; justify-content: space-between; align-items: center; }
.ups-name { font-size: 17px; font-weight: 700; color: var(--text-primary); letter-spacing: 2px; }
.ups-load-row { display: flex; flex-direction: column; padding-bottom: 8px; border-bottom: 1px solid rgba(0,150,255,0.1); }
.ups-load-row > * + * { margin-top: 5px; }
.ups-load-item { display: flex; align-items: center; }
.ups-load-item > * + * { margin-left: 8px; }
.ups-phase { font-size: 12px; color: var(--text-muted); width: 28px; }
.ups-load-bar-bg { flex: 1; height: 10px; background: rgba(255,255,255,0.05); border-radius: 5px; overflow: hidden; }
.ups-load-bar { height: 100%; border-radius: 5px; transition: width 0.6s ease; }
.ups-load-val { font-family: var(--font-digital); font-size: 13px; color: var(--text-accent); width: 36px; text-align: right; }
.ups-params-dyn { display: grid; grid-template-columns: repeat(2, 1fr); gap: 4px 10px; }
.up-item { display: flex; justify-content: space-between; align-items: center; padding: 2px 0; }
.up-label { font-size: 13px; color: var(--text-muted); }
.up-val { font-family: var(--font-digital); font-size: 15px; color: var(--text-accent); font-weight: 600; }

/* pdu-card 动态版 */
.pdu-card-dyn { padding: 10px; display: flex; flex-direction: column; overflow: hidden; }
.pdu-card-dyn > * + * { margin-top: 6px; }
.pdu-card-hd { display: flex; justify-content: space-between; align-items: center; padding-bottom: 5px; border-bottom: 1px solid rgba(0,150,255,0.1); }
.pdu-name { font-size: 16px; font-weight: 700; color: var(--text-primary); letter-spacing: 1px; }
.pdu-input-row-dyn { display: flex; }
.pdu-input-row-dyn > * + * { margin-left: 6px; }
.pdu-phase-tag { flex: 1; text-align: center; font-size: 12px; font-family: var(--font-digital); color: var(--text-accent); background: var(--bg-widget); padding: 3px 4px; border-radius: var(--radius-sm); }
.pdu-power-dyn { display: flex; }
.pdu-power-dyn > * + * { margin-left: 8px; }
.pp-item { flex: 1; text-align: center; background: var(--bg-widget); border-radius: var(--radius-sm); padding: 4px; }
.pp-label { font-size: 11px; color: var(--text-muted); display: block; }
.pp-val { font-family: var(--font-digital); font-size: 15px; color: var(--text-accent); font-weight: 600; }
.pdu-br-mini { display: flex; flex-direction: column; flex: 1; overflow-y: auto; min-height: 0; }
.pdu-br-mini > * + * { margin-top: 2px; }
.pbm-row { display: flex; align-items: center; padding: 3px 6px; background: var(--bg-widget); border-radius: 3px; }
.pbm-row > * + * { margin-left: 8px; }
.pbm-name { font-size: 12px; color: var(--text-secondary); width: 50px; }
.pbm-cur { font-family: var(--font-digital); font-size: 13px; color: var(--text-accent); width: 40px; text-align: right; }
.pbm-pwr { font-family: var(--font-digital); font-size: 12px; color: var(--text-secondary); width: 45px; text-align: right; }

/* misc */
.widget-unknown { padding: 12px; text-align: center; opacity: 0.5; }
</style>
