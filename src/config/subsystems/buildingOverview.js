/**
 * 楼宇总览页
 *
 * 左侧：楼宇级运行指标 + 规划接入子系统
 * 中间：已接入子系统卡片（点击进入对应子系统）
 * 右侧：楼宇实时告警（当前阶段只汇总已接入子系统的告警）
 */
import { subsystemCatalog } from '../building.js'

// 每个子系统的卡片摘要指标（演示阶段使用占位 xid）
const SUMMARY = {
  hvac: {
    metricLabel: '平均温度', metricXid: '11000101', metricUnit: '°C', metricDecimals: 1,
    metric2Label: '运行机组', metric2Xid: '11000104', metric2Unit: '台', metric2Decimals: 0,
    alarmCountXid: '11000106',
  },
  boiler: {
    metricLabel: '1# 蒸汽压力', metricXid: '04140149', metricUnit: 'MPa', metricDecimals: 2,
    metric2Label: '2# 蒸汽压力', metric2Xid: '04140249', metric2Unit: 'MPa', metric2Decimals: 2,
    alarmCountXid: '04140124',
  },
  lighting: {
    metricLabel: '照明总功率', metricXid: '13000101', metricUnit: 'kW', metricDecimals: 1,
    metric2Label: '今日能耗', metric2Xid: '13000103', metric2Unit: 'kWh', metric2Decimals: 0,
    alarmCountXid: '13000106',
  },
  'network-room': {
    metricLabel: 'UPS 输出功率', metricXid: '14020114', metricUnit: 'kW', metricDecimals: 2,
    metric2Label: '环境测点', metric2Xid: '14000107', metric2Unit: '个', metric2Decimals: 0,
    alarmCountXid: '14040110',
  },
  datacenter: {
    metricLabel: '平均温度', metricXid: '14120102', metricUnit: '°C', metricDecimals: 1,
    metric2Label: '平均湿度', metric2Xid: '14120103', metric2Unit: '%RH', metric2Decimals: 1,
    alarmCountXid: '14129901',
  },
}

const subsystemCards = subsystemCatalog
  .filter(s => s.status === 'ready' && SUMMARY[s.code])
  .map(s => ({
    xid: `_subsystem_${s.code}_`, // 以 _ 开头，不会作为数据点请求
    widget: 'subsystem-card',
    label: s.name,
    config: {
      code: s.code,
      icon: s.icon,
      path: `/subsystem/${s.code}`,
      ...SUMMARY[s.code],
    },
  }))

export const buildingOverviewPage = {
  code: 'building-overview',
  name: '楼宇总览',
  columns: '340px 1fr 360px',
  sections: [
    {
      code: 'building-kpi',
      name: '楼宇运行指标',
      zone: 'left',
      sort: 1,
      layout: 'grid',
      gridCols: 2,
      bindings: [
        { xid: '10000101', widget: 'metric-card', label: '楼宇总功率', unit: 'kW', config: { size: 'small' } },
        { xid: '10000102', widget: 'metric-card', label: '今日总能耗', unit: 'kWh', config: { size: 'small' } },
        { xid: '10000103', widget: 'metric-card', label: '平均温度', unit: '°C', config: { size: 'small' } },
        { xid: '10000107', widget: 'metric-card', label: '已接入子系统', unit: '个', config: { size: 'small', decimals: 0 } },
      ],
    },
    {
      code: 'building-planned',
      name: '规划接入子系统',
      zone: 'left',
      sort: 2,
      layout: 'planned',
      bindings: [],
    },
    {
      code: 'building-subsystems',
      name: '子系统总览',
      zone: 'center',
      sort: 1,
      layout: 'grid',
      gridCols: 2,
      bindings: subsystemCards,
    },
    {
      code: 'building-trend',
      name: '24h 楼宇总功率趋势',
      zone: 'center',
      sort: 2,
      layout: 'trend-multi',
      flex: true,
      bindings: [
        { xid: '10000104', widget: 'trend-chart', label: '楼宇总功率', series: '楼宇总功率', group: 'building-power', color: '#00d4ff', config: { unit: 'kW', min: 0, height: '100%' } },
      ],
    },
    {
      code: 'building-alarms',
      name: '楼宇实时告警',
      zone: 'right',
      sort: 1,
      flex: true,
      bindings: [
        { xid: '_active_alarms_', widget: 'alarm-list', config: { maxItems: 10, filter: 'building', refXids: ['11', '12', '13', '14'] } },
      ],
    },
  ],
}
