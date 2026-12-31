/**
 * 蒸汽锅炉系统
 *
 * 监控点位对应《Modbus RTU_TCP_全量数据点》点表：
 *   设备 1#：04140101 ~ 04140153
 *   设备 2#：04140201 ~ 04140253
 * 页面展示主要实时指标：蒸汽压力、排烟温度、冷凝器排烟温度、
 * 给水泵频率反馈/给定频率、燃烧控制器启停、锅炉系统故障报警。
 */
function makeBoilerXids(seq) {
  const no = String(seq).padStart(2, '0')
  const prefix = `0414${no}`
  return {
    xid: `${prefix}25`, // 锅炉系统启停状态
    config: {
      pressureXid: `${prefix}49`,        // 蒸汽压力
      flueTempXid: `${prefix}50`,        // 排烟温度
      condenserTempXid: `${prefix}51`,   // 冷凝器排烟温度
      pumpFreqXid: `${prefix}52`,        // 给水泵频率反馈
      pumpSetFreqXid: `${prefix}53`,     // 给水泵给定频率
      burnerXid: `${prefix}23`,          // 燃烧控制器启停
      alarmXid: `${prefix}24`,           // 锅炉系统故障报警
    },
  }
}

const boilerUnits = Array.from({ length: 2 }, (_, index) => {
  const made = makeBoilerXids(index + 1)
  return {
    xid: made.xid,
    widget: 'boiler-card',
    label: `蒸汽锅炉-${index + 1}#`,
    group: 'boiler',
    config: made.config,
  }
})

export default {
  code: 'boiler',
  pages: [
    {
      code: 'boiler',
      name: '蒸汽锅炉系统',
      columns: '340px 1fr 340px',
      sections: [
        {
          code: 'boiler-metrics',
          name: '锅炉运行参数',
          zone: 'left',
          sort: 1,
          layout: 'grid',
          gridCols: 2,
          bindings: [
            { xid: '04140149', widget: 'metric-card', label: '1# 蒸汽压力', unit: 'MPa', warningThreshold: 1.15, alarmThreshold: 1.25, config: { size: 'small', decimals: 2 } },
            { xid: '04140249', widget: 'metric-card', label: '2# 蒸汽压力', unit: 'MPa', warningThreshold: 1.15, alarmThreshold: 1.25, config: { size: 'small', decimals: 2 } },
            { xid: '04140150', widget: 'metric-card', label: '1# 排烟温度', unit: '°C', config: { size: 'small', decimals: 1 } },
            { xid: '04140250', widget: 'metric-card', label: '2# 排烟温度', unit: '°C', config: { size: 'small', decimals: 1 } },
          ],
        },
        {
          code: 'boiler-trend',
          name: '24h 蒸汽压力趋势',
          zone: 'left',
          sort: 2,
          layout: 'trend-multi',
          flex: true,
          bindings: [
            { xid: '04140149', widget: 'trend-chart', label: '1# 蒸汽压力', series: '1# 蒸汽压力', group: 'boiler-pressure', color: '#ff9800', config: { unit: 'MPa', min: 0.8, max: 1.4, height: '100%' } },
            { xid: '04140249', widget: 'trend-chart', label: '2# 蒸汽压力', series: '2# 蒸汽压力', group: 'boiler-pressure', color: '#5dade2', config: { unit: 'MPa', min: 0.8, max: 1.4, height: '100%' } },
          ],
        },
        {
          code: 'boiler-units',
          name: '锅炉机组运行状态',
          zone: 'center',
          sort: 1,
          layout: 'grid',
          gridCols: 2,
          bindings: boilerUnits,
          deviceList: {
            addLabel: '添加锅炉',
            unit: '台',
            widget: 'boiler-card',
            group: 'boiler',
            labelPrefix: '蒸汽锅炉-',
            labelSuffix: '#',
            makeXids(seq) {
              return makeBoilerXids(seq)
            },
            extractSeq(device) {
              const m = /^0414(\d{2})25$/.exec(device?.xid || '')
              return m ? Number(m[1]) : 0
            },
          },
        },
        {
          code: 'boiler-flue-trend',
          name: '24h 排烟温度趋势',
          zone: 'center',
          sort: 2,
          layout: 'trend-multi',
          flex: true,
          bindings: [
            { xid: '04140150', widget: 'trend-chart', label: '1# 排烟温度', series: '1# 排烟温度', group: 'boiler-flue', color: '#ffb74d', config: { unit: '°C', min: 100, max: 250, height: '100%' } },
            { xid: '04140250', widget: 'trend-chart', label: '2# 排烟温度', series: '2# 排烟温度', group: 'boiler-flue', color: '#00e676', config: { unit: '°C', min: 100, max: 250, height: '100%' } },
          ],
        },
        {
          code: 'boiler-pump',
          name: '给水泵频率',
          zone: 'right',
          sort: 1,
          bindings: [
            {
              xid: '04140152', widget: 'gauge-panel', label: '1# 给水泵频率反馈', unit: 'Hz',
              config: {
                max: 50, size: 130, decimals: 1,
                colorStops: [
                  { pct: 0, color: '#00d4ff' },
                ],
              },
            },
          ],
        },
        {
          code: 'boiler-alarms',
          name: '实时告警',
          zone: 'right',
          sort: 2,
          flex: true,
          bindings: [
            { xid: '_active_alarms_', widget: 'alarm-list', config: { maxItems: 8, filter: 'boiler', refXid: '12' } },
          ],
        },
      ],
    },
  ],
}
