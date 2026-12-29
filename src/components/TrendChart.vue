<script setup>
import { ref, onMounted, onUnmounted, watch, nextTick } from 'vue'
import * as echarts from 'echarts'

const props = defineProps({
  data: {
    type: Array,
    default: () => []
    // [{ time: '...', value: 123 }, ...]
  },
  type: {
    type: String,
    default: 'line' // line | bar | area
  },
  color: {
    type: String,
    default: '#00d4ff'
  },
  unit: {
    type: String,
    default: ''
  },
  height: {
    type: String,
    default: '100%'
  },
  min: {
    type: Number,
    default: undefined
  },
  max: {
    type: Number,
    default: undefined
  },
  showArea: {
    type: Boolean,
    default: true
  },
  smooth: {
    type: Boolean,
    default: true
  },
  // 多系列支持（优先级高于 data + secondaryData）
  seriesList: {
    type: Array,
    default: null
    // [{ name: '总功率', data: [{time,value}], color: '#fff', areaColor: 'rgba(...)' }, ...]
  },
  showLegend: {
    type: Boolean,
    default: false
  },
  // 双Y轴支持
  secondaryData: {
    type: Array,
    default: null
  },
  secondaryColor: {
    type: String,
    default: '#00e676'
  },
  secondaryUnit: {
    type: String,
    default: ''
  },
  secondaryMin: {
    type: Number,
    default: undefined
  },
  secondaryMax: {
    type: Number,
    default: undefined
  },
  splitNumber: {
    type: Number,
    default: undefined
  },
  interval: {
    type: Number,
    default: undefined
  }
})

const chartRef = ref(null)
let chart = null

function buildOption() {
  // 通用 tooltip formatter：数值统一保留2位小数
  function tooltipFormatter(params) {
    const items = Array.isArray(params) ? params : [params]
    let html = items[0].axisValue + '<br/>'
    for (const p of items) {
      const val = typeof p.value === 'number' ? p.value.toFixed(2) : p.value
      const dot = `<span style="display:inline-block;margin-right:5px;border-radius:50%;width:8px;height:8px;background:${p.color}"></span>`
      html += `${dot}${p.seriesName}: ${val}<br/>`
    }
    return html
  }

  // 多系列模式
  if (props.seriesList && props.seriesList.length > 0) {
    const timeData = (props.seriesList[0].data || []).map(d => {
      const t = d.time || d.date || ''
      if (t.length > 16) return t.slice(5, 16).replace('T', ' ')
      if (t.length >= 10) return t.slice(5, 10)
      return t  // 短格式直接使用，如 "06/18"
    })
    const colors = ['#ff6b6b', '#5dade2', '#00e676', '#ffc107', '#ff9800', '#00d4ff']
    return {
      grid: { top: 28, right: 20, bottom: 20, left: 55 },
      xAxis: {
        type: 'category', data: timeData,
        axisLine: { lineStyle: { color: 'rgba(0,150,255,0.2)' } },
        axisTick: { show: false },
        axisLabel: { color: '#557799', fontSize: 10, interval: Math.max(1, Math.floor(timeData.length / 8)) }
      },
      yAxis: {
        type: 'value', min: props.min, max: props.max, splitNumber: props.splitNumber, interval: props.interval,
        axisLabel: { color: '#557799', fontSize: 10, formatter: `{value} ${props.unit}`, hideOverlap: true },
        splitLine: { lineStyle: { color: 'rgba(0,150,255,0.08)' } }
      },
      series: props.seriesList.map((s, i) => ({
        name: s.name || `series${i}`,
        type: s.type || 'line',
        data: (s.data || []).map(d => d.value ?? d),
        smooth: props.smooth,
        symbol: 'none',
        lineStyle: { color: s.color || colors[i % colors.length], width: 2 },
        areaStyle: props.showArea && s.showArea !== false ? {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: (s.areaColor || (s.color || colors[i % colors.length])).replace(')', ',0.25)') },
            { offset: 1, color: 'rgba(0,212,255,0.01)' }
          ])
        } : undefined
      })),
      legend: props.showLegend ? {
        top: 0,
        textStyle: { color: '#90b8d8', fontSize: 11 },
        itemWidth: 14, itemHeight: 8
      } : undefined,
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(8,28,55,0.9)',
        borderColor: 'rgba(0,180,255,0.3)',
        textStyle: { color: '#e0f0ff', fontSize: 12 },
        formatter: tooltipFormatter
      }
    }
  }

  const timeData = props.data.map(d => {
    const t = d.time || d.date || ''
    if (t.length > 16) return t.slice(5, 16).replace('T', ' ')
    if (t.length >= 10) return t.slice(5, 10)
    return t  // 短格式直接使用，如 "06/18"
  })

  const series = [{
    name: props.unit || 'value',
    type: 'line',
    data: props.data.map(d => d.value ?? d),
    smooth: props.smooth,
    symbol: 'none',
    lineStyle: { color: props.color, width: 2 },
    areaStyle: props.showArea ? {
      color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
        { offset: 0, color: props.color.replace(')', ',0.3)').replace('rgb', 'rgba') || `rgba(0,212,255,0.3)` },
        { offset: 1, color: 'rgba(0,212,255,0.01)' }
      ])
    } : undefined
  }]

  const yAxis = [{
    type: 'value',
    min: props.min,
    max: props.max,
    splitNumber: props.splitNumber,
    interval: props.interval,
    axisLabel: {
      color: '#557799',
      fontSize: 10,
      formatter: `{value} ${props.unit}`,
      hideOverlap: true
    },
    splitLine: { lineStyle: { color: 'rgba(0,150,255,0.08)' } }
  }]

  if (props.secondaryData && props.secondaryData.length > 0) {
    series.push({
      name: props.secondaryUnit || 'value2',
      type: 'line',
      yAxisIndex: 1,
      data: props.secondaryData.map(d => d.value ?? d),
      smooth: props.smooth,
      symbol: 'none',
      lineStyle: { color: props.secondaryColor, width: 2 },
      areaStyle: props.showArea ? {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: `rgba(0,230,118,0.3)` },
          { offset: 1, color: 'rgba(0,230,118,0.01)' }
        ])
      } : undefined
    })
    yAxis.push({
      type: 'value',
      min: props.secondaryMin,
      max: props.secondaryMax,
      axisLabel: {
        color: '#557799',
        fontSize: 10,
        formatter: `{value} ${props.secondaryUnit}`,
        hideOverlap: true
      },
      splitLine: { show: false }
    })
  }

  return {
    grid: { top: 15, right: props.secondaryData ? 45 : 20, bottom: 25, left: 50 },
    xAxis: {
      type: 'category',
      data: timeData,
      axisLine: { lineStyle: { color: 'rgba(0,150,255,0.2)' } },
      axisTick: { show: false },
      axisLabel: {
        color: '#557799',
        fontSize: 10,
        interval: Math.max(1, Math.floor(timeData.length / 8))
      }
    },
    yAxis,
    series,
    tooltip: {
      trigger: 'axis',
      backgroundColor: 'rgba(8,28,55,0.9)',
      borderColor: 'rgba(0,180,255,0.3)',
      textStyle: { color: '#e0f0ff', fontSize: 12 },
      formatter: tooltipFormatter
    },
    legend: { show: false }
  }
}

function renderChart() {
  if (!chartRef.value) return
  if (!chart) {
    chart = echarts.init(chartRef.value)
  }
  chart.setOption(buildOption(), true)
}

onMounted(async () => {
  await nextTick()
  renderChart()
})

watch(() => [props.data, props.secondaryData, props.seriesList], () => {
  renderChart()
}, { deep: true })

const resizeObserver = new ResizeObserver(() => {
  chart?.resize()
})

onMounted(() => {
  if (chartRef.value) resizeObserver.observe(chartRef.value)
})

onUnmounted(() => {
  resizeObserver.disconnect()
  chart?.dispose()
})
</script>

<template>
  <div ref="chartRef" :style="{ width: '100%', height }"></div>
</template>
