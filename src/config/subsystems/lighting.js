/**
 * 智能照明系统
 *
 * 说明：xid 为演示阶段的占位编码，接入真实数据时替换为后端数据点即可。
 */
const lightingAreas = [
  { no: '01', name: '大堂照明', mode: '定时控制' },
  { no: '02', name: '一层公共走廊', mode: '感应控制' },
  { no: '03', name: '二层公共走廊', mode: '感应控制' },
  { no: '04', name: '电梯厅照明', mode: '定时控制' },
  { no: '05', name: '地下车库照明', mode: '定时+感应' },
  { no: '06', name: '室外景观照明', mode: '光控' },
].map(a => {
  const prefix = `1301${a.no}`
  return {
    xid: `${prefix}01`, // 开/关状态
    widget: 'lighting-card',
    label: a.name,
    group: 'lighting',
    config: {
      brightnessXid: `${prefix}02`,
      powerXid: `${prefix}03`,
      energyXid: `${prefix}04`,
      faultXid: `${prefix}05`,
      mode: a.mode,
    },
  }
})

export default {
  code: 'lighting',
  pages: [
    {
      code: 'lighting',
      name: '智能照明系统',
      columns: '340px 1fr 340px',
      sections: [
        {
          code: 'lighting-stats',
          name: '照明运行概览',
          zone: 'left',
          sort: 1,
          layout: 'grid',
          gridCols: 2,
          bindings: [
            { xid: '13000101', widget: 'metric-card', label: '照明总功率', unit: 'kW', config: { size: 'small' } },
            { xid: '13000102', widget: 'metric-card', label: '开启回路', unit: '路', config: { size: 'small', decimals: 0 } },
            { xid: '13000103', widget: 'metric-card', label: '今日能耗', unit: 'kWh', config: { size: 'small' } },
            { xid: '13000105', widget: 'metric-card', label: '节电率', unit: '%', config: { size: 'small' } },
          ],
        },
        {
          code: 'lighting-trend',
          name: '24h 照明功率趋势',
          zone: 'left',
          sort: 2,
          layout: 'trend-multi',
          flex: true,
          bindings: [
            { xid: '13000101', widget: 'trend-chart', label: '照明功率', series: '照明功率', group: 'lighting-power', color: '#ffc107', config: { unit: 'kW', min: 0, height: '100%' } },
          ],
        },
        {
          code: 'lighting-areas',
          name: '区域照明回路',
          zone: 'center',
          sort: 1,
          layout: 'grid',
          gridCols: 2,
          flex: true,
          stretch: true,
          bindings: lightingAreas,
          deviceList: {
            addLabel: '添加照明回路',
            unit: '路',
            widget: 'lighting-card',
            group: 'lighting',
            labelPrefix: '照明回路-',
            labelSuffix: '',
            makeXids(seq) {
              const no = String(seq).padStart(2, '0')
              const prefix = `1301${no}`
              return {
                xid: `${prefix}01`,
                config: {
                  brightnessXid: `${prefix}02`,
                  powerXid: `${prefix}03`,
                  energyXid: `${prefix}04`,
                  faultXid: `${prefix}05`,
                  mode: '定时控制',
                },
              }
            },
            extractSeq(device) {
              const m = /^1301(\d{2})01$/.exec(device?.xid || '')
              return m ? Number(m[1]) : 0
            },
            textFields: [
              { key: 'config.mode', label: '控制模式', path: ['config', 'mode'] },
            ],
          },
        },
        {
          code: 'lighting-rate',
          name: '回路开启率',
          zone: 'right',
          sort: 1,
          bindings: [
            { xid: '13000102', widget: 'gauge-panel', label: '开启回路', unit: '路', config: { max: 6, maxFromSection: 'lighting-areas', size: 130, decimals: 0 } },
          ],
        },
        {
          code: 'lighting-alarms',
          name: '实时告警',
          zone: 'right',
          sort: 2,
          flex: true,
          bindings: [
            { xid: '_active_alarms_', widget: 'alarm-list', config: { maxItems: 8, filter: 'lighting', refXid: '13' } },
          ],
        },
      ],
    },
  ],
}
