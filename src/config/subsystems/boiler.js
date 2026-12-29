/**
 * 蒸汽锅炉系统
 *
 * 说明：xid 为演示阶段的占位编码，接入真实数据时替换为后端数据点即可。
 */
const boilerUnits = Array.from({ length: 2 }, (_, i) => {
  const no = String(i + 1).padStart(2, '0')
  const prefix = `1201${no}`
  return {
    xid: `${prefix}01`, // 运行状态
    widget: 'boiler-card',
    label: `蒸汽锅炉-${i + 1}#`,
    group: 'boiler',
    config: {
      pressureXid: `${prefix}02`,
      tempXid: `${prefix}03`,
      waterLevelXid: `${prefix}04`,
      burnerXid: `${prefix}05`,
      gasFlowXid: `${prefix}06`,
      alarmXid: `${prefix}07`,
    },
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
            { xid: '12000101', widget: 'metric-card', label: '蒸汽总管压力', unit: 'MPa', warningThreshold: 1.15, alarmThreshold: 1.25, config: { size: 'small' } },
            { xid: '12000102', widget: 'metric-card', label: '蒸汽温度', unit: '°C', warningThreshold: 195, alarmThreshold: 205, config: { size: 'small' } },
            { xid: '12000103', widget: 'metric-card', label: '给水温度', unit: '°C', warningThreshold: 105, alarmThreshold: 110, config: { size: 'small' } },
            { xid: '12000104', widget: 'metric-card', label: '燃气流量', unit: 'Nm³/h', config: { size: 'small' } },
          ],
        },
        {
          code: 'boiler-trend',
          name: '24h 蒸汽压力与温度趋势',
          zone: 'left',
          sort: 2,
          layout: 'trend-dual',
          flex: true,
          bindings: [
            { xid: '12000101', widget: 'trend-chart', label: '蒸汽压力', series: '蒸汽压力', group: 'boiler-steam', color: '#ff9800', config: { unit: 'MPa', min: 0.8, max: 1.4, height: '100%' } },
            { xid: '12000102', widget: 'trend-chart', label: '蒸汽温度', series: '蒸汽温度', group: 'boiler-steam', color: '#5dade2', config: { unit: '°C', min: 150, max: 220, height: '100%' } },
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
              const no = String(seq).padStart(2, '0')
              const prefix = `1201${no}`
              return {
                xid: `${prefix}01`,
                config: {
                  pressureXid: `${prefix}02`,
                  tempXid: `${prefix}03`,
                  waterLevelXid: `${prefix}04`,
                  burnerXid: `${prefix}05`,
                  gasFlowXid: `${prefix}06`,
                  alarmXid: `${prefix}07`,
                },
              }
            },
            extractSeq(device) {
              const m = /^1201(\d{2})01$/.exec(device?.xid || '')
              return m ? Number(m[1]) : 0
            },
          },
        },
        {
          code: 'boiler-gas-trend',
          name: '24h 燃气流量趋势',
          zone: 'center',
          sort: 2,
          layout: 'trend-multi',
          flex: true,
          bindings: [
            { xid: '12000104', widget: 'trend-chart', label: '燃气流量', series: '燃气流量', group: 'boiler-gas', color: '#ffb74d', config: { unit: 'Nm³/h', min: 0, height: '100%' } },
          ],
        },
        {
          code: 'boiler-efficiency',
          name: '能效指标',
          zone: 'right',
          sort: 1,
          bindings: [
            {
              xid: '12000107', widget: 'gauge-panel', label: '锅炉热效率', unit: '%',
              config: {
                max: 100, size: 130, decimals: 1,
                // 能效越高越好，与负载率类指标方向相反
                colorStops: [
                  { pct: 0, color: '#ff3d4f' },
                  { pct: 70, color: '#ffc107' },
                  { pct: 85, color: '#00e676' },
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
