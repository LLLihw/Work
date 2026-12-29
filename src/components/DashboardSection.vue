<script setup>
import { computed } from 'vue'
import DynamicWidget from './DynamicWidget.vue'
import TrendChart from './TrendChart.vue'
import { plannedSubsystems } from '../config/registry.js'

/**
 * 通用区块渲染器
 * layout:
 *   widgets（默认）  纵向排列 DynamicWidget
 *   grid            网格排列 DynamicWidget（gridCols 控制列数）
 *   trend-dual      前两个 trend-chart binding → 双轴趋势
 *   trend-multi     binding 中所有 trend-chart → 多系列趋势
 *   planned         规划中子系统标签列表（楼宇总览用）
 */
const props = defineProps({
  section: { type: Object, required: true },
  mergedSections: { type: Array, default: () => [] },
  alarmData: { type: Array, default: () => [] },
  allBindings: { type: Array, default: () => [] },
})
const emit = defineEmits(['refresh'])

const layout = computed(() => props.section.layout || 'widgets')
function visibleBindings(section) {
  return (section?.bindings || []).filter(b => b && !b._hidden)
}
const bindings = computed(() => visibleBindings(props.section))
const mergedVisible = computed(() => (props.mergedSections || []).filter(sub => visibleBindings(sub).length > 0))
function gridStyleFor(section) {
  const minWidth = Number(section?.gridMinWidth)
  if (Number.isFinite(minWidth) && minWidth > 0) {
    return {
      gridTemplateColumns: `repeat(auto-fit, minmax(min(${minWidth}px, 100%), 1fr))`,
    }
  }
  return {
    gridTemplateColumns: `repeat(${section?.gridCols || 2}, minmax(0, 1fr))`,
  }
}
const gridStyle = computed(() => gridStyleFor(props.section))
const panelStyle = computed(() => (
  props.section.maxHeight ? { maxHeight: props.section.maxHeight } : null
))
// 设备较多时不再强行把所有卡片压缩进一屏，改为允许滚动
const shouldStretch = computed(() => !!props.section.stretch && bindings.value.length <= 6)

const dual = computed(() => {
  if (layout.value !== 'trend-dual' || bindings.value.length < 2) return null
  const [a, b] = bindings.value
  const cfgA = a.config || {}
  const cfgB = b.config || {}
  return {
    data: (a._history || []).map(p => ({ time: p.time, value: p.value })),
    secondaryData: (b._history || []).map(p => ({ time: p.time, value: p.value })),
    color: a.color || '#ff6b6b',
    secondaryColor: b.color || '#5dade2',
    unit: cfgA.unit || a.unit || '',
    secondaryUnit: cfgB.unit || b.unit || '',
    min: cfgA.min,
    max: cfgA.max,
    secondaryMin: cfgB.min,
    secondaryMax: cfgB.max,
    height: cfgA.height || '100%',
  }
})

const multi = computed(() => {
  if (layout.value !== 'trend-multi') return null
  const charts = bindings.value.filter(b => b.widget === 'trend-chart')
  if (!charts.length) return null
  const cfg = charts[0].config || {}
  return {
    seriesList: charts.map(b => ({
      name: b.series || b.label,
      data: (b._history || []).map(p => ({ time: p.time, value: p.value })),
      color: b.color || (b.config && b.config.color) || '#00d4ff',
    })),
    unit: cfg.unit || charts[0].unit || '',
    min: cfg.min,
    max: cfg.max,
    height: cfg.height || '100%',
  }
})
</script>

<template>
  <div :class="['panel', 'panel-decorated', 'section-panel', { 'section-flex': section.flex }]" :style="panelStyle">
    <div class="corner-bl"></div>
    <div class="corner-tr"></div>
    <div class="panel-title">{{ section.name }}</div>
    <div class="section-content">
      <TrendChart
        v-if="layout === 'trend-dual' && dual"
        :data="dual.data"
        :secondaryData="dual.secondaryData"
        :color="dual.color"
        :secondaryColor="dual.secondaryColor"
        :unit="dual.unit"
        :secondaryUnit="dual.secondaryUnit"
        :min="dual.min"
        :max="dual.max"
        :secondaryMin="dual.secondaryMin"
        :secondaryMax="dual.secondaryMax"
        :height="dual.height"
      />
      <TrendChart
        v-else-if="layout === 'trend-multi' && multi"
        :seriesList="multi.seriesList"
        :unit="multi.unit"
        :min="multi.min"
        :max="multi.max"
        :height="multi.height"
        :showLegend="true"
      />
      <div v-else-if="layout === 'planned'" class="planned-list">
        <span v-for="s in plannedSubsystems" :key="s.code" class="planned-chip">
          <span class="planned-icon">{{ s.icon }}</span>{{ s.name }}
        </span>
        <div v-if="plannedSubsystems.length === 0" class="planned-empty">全部子系统已接入</div>
      </div>
      <template v-else>
        <div
          v-if="bindings.length"
          :class="['widgets-wrap', layout === 'grid' ? 'widgets-grid' : 'widgets-col', { 'widgets-stretch': shouldStretch }]"
          :style="layout === 'grid' ? gridStyle : null"
        >
          <DynamicWidget
            v-for="b in bindings"
            :key="b.deviceId || b.xid || b.label"
            :binding="b"
            :alarmData="alarmData"
            :sectionBindings="bindings"
            :allBindings="allBindings"
            @refresh="emit('refresh')"
          />
        </div>
        <template v-for="(sub, index) in mergedVisible" :key="sub.code">
          <div :class="['merged-section', { 'merged-section-first': index === 0 && !bindings.length }]">
            <div v-if="sub.name" class="merged-title">{{ sub.name }}</div>
            <div
              :class="['widgets-wrap', sub.layout === 'grid' ? 'widgets-grid' : 'widgets-col']"
              :style="sub.layout === 'grid' ? gridStyleFor(sub) : null"
            >
              <DynamicWidget
                v-for="b in visibleBindings(sub)"
                :key="b.deviceId || b.xid || b.label"
                :binding="b"
                :alarmData="alarmData"
                :sectionBindings="visibleBindings(sub)"
                :allBindings="allBindings"
                @refresh="emit('refresh')"
              />
            </div>
          </div>
        </template>
      </template>
    </div>
  </div>
</template>

<style scoped>
.section-panel {
  display: flex;
  flex-direction: column;
  min-height: 0;
  flex-shrink: 0;
  overflow: hidden;
}
.section-flex {
  flex: 1 1 0;
  min-height: 200px;
}
.section-content {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
}
.widgets-col {
  display: flex;
  flex-direction: column;
}
.widgets-col > * + * { margin-top: 8px; }
.widgets-grid {
  display: grid;
  gap: 8px;
  align-content: start;
}
.widgets-stretch {
  height: 100%;
  grid-auto-rows: minmax(0, 1fr);
  align-content: stretch;
}
.merged-section {
  margin-top: 10px;
  padding-top: 8px;
  border-top: 1px dashed rgba(0, 180, 255, 0.16);
}
.merged-section-first {
  margin-top: 0;
  padding-top: 0;
  border-top: none;
}
.merged-title {
  margin-bottom: 6px;
  font-size: 12px;
  color: var(--text-muted);
}
.planned-list {
  display: flex;
  flex-wrap: wrap;
}
.planned-list > * { margin: 0 8px 8px 0; }
.planned-chip {
  display: inline-flex;
  align-items: center;
  padding: 6px 10px;
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.025);
  border: 1px dashed rgba(0, 180, 255, 0.2);
  color: var(--text-muted);
  font-size: 13px;
  white-space: nowrap;
}
.planned-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  margin-right: 6px;
  border-radius: 50%;
  background: rgba(0, 180, 255, 0.08);
  font-size: 11px;
  color: var(--text-secondary);
}
.planned-empty {
  color: var(--text-muted);
  font-size: 14px;
  padding: 8px 0;
}
</style>
