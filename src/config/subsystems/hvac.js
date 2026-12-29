/**
 * 公共区暖通自控系统
 *
 * 说明：以下 xid 为演示阶段的占位编码（遵循 8 位 xid 规范），
 * 接入真实数据时替换为后端数据点即可，页面/组件逻辑无需改动。
 */
const ahuUnits = Array.from({ length: 4 }, (_, i) => {
  const no = String(i + 1).padStart(2, '0')
  const prefix = `1101${no}`
  return {
    xid: `${prefix}01`, // 运行状态
    widget: 'ahu-card',
    label: `AHU-${i + 1}#`,
    group: 'ahu',
    config: {
      supplyTempXid: `${prefix}02`,
      returnTempXid: `${prefix}03`,
      fanFreqXid: `${prefix}04`,
      valveXid: `${prefix}05`,
      filterXid: `${prefix}06`,
      alarmXid: `${prefix}07`,
      switchXid: `${prefix}08`, // 开关控制点（1=开启，0=关闭）
    },
  }
})

export default {
  code: 'hvac',
  pages: [
    {
      code: 'hvac',
      name: '公共区暖通自控系统',
      columns: '340px 1fr 340px',
      sections: [
        {
          code: 'hvac-env',
          name: '公共区环境',
          zone: 'left',
          sort: 1,
          layout: 'grid',
          gridCols: 2,
          bindings: [
            { xid: '11000101', widget: 'metric-card', label: '平均温度', unit: '°C', warningThreshold: 26, alarmThreshold: 28, config: { size: 'small' } },
            { xid: '11000102', widget: 'metric-card', label: '平均湿度', unit: '%RH', warningThreshold: 65, alarmThreshold: 75, config: { size: 'small' } },
            { xid: '11000103', widget: 'metric-card', label: 'CO₂浓度', unit: 'ppm', warningThreshold: 800, alarmThreshold: 1000, config: { size: 'small' } },
            { xid: '11000104', widget: 'metric-card', label: '运行机组', unit: '台', config: { size: 'small', decimals: 0 } },
          ],
        },
        {
          code: 'hvac-trend',
          name: '24h 温湿度趋势',
          zone: 'left',
          sort: 2,
          layout: 'trend-dual',
          flex: true,
          bindings: [
            { xid: '11000101', widget: 'trend-chart', label: '温度', series: '温度', group: 'hvac-env', color: '#ff6b6b', config: { unit: '°C', min: 15, max: 35, height: '100%' } },
            { xid: '11000102', widget: 'trend-chart', label: '湿度', series: '湿度', group: 'hvac-env', color: '#5dade2', config: { unit: '%RH', min: 30, max: 80, height: '100%' } },
          ],
        },
        {
          code: 'hvac-ahu',
          name: '空调机组运行状态',
          zone: 'center',
          sort: 1,
          layout: 'grid',
          gridCols: 2,
          bindings: ahuUnits,
          // 设备列表元数据：配置页据此新增/删除空调机组，运行时据此还原卡片绑定
          deviceList: {
            addLabel: '添加空调机组',
            unit: '台',
            widget: 'ahu-card',
            group: 'ahu',
            labelPrefix: 'AHU-',
            labelSuffix: '#',
            makeXids(seq) {
              const no = String(seq).padStart(2, '0')
              const prefix = `1101${no}`
              return {
                xid: `${prefix}01`,
                config: {
                  supplyTempXid: `${prefix}02`,
                  returnTempXid: `${prefix}03`,
                  fanFreqXid: `${prefix}04`,
                  valveXid: `${prefix}05`,
                  filterXid: `${prefix}06`,
                  alarmXid: `${prefix}07`,
                  switchXid: `${prefix}08`,
                },
              }
            },
            extractSeq(device) {
              const m = /^1101(\d{2})01$/.exec(device?.xid || '')
              return m ? Number(m[1]) : 0
            },
          },
        },
        {
          code: 'hvac-co2-trend',
          name: '24h CO₂浓度趋势',
          zone: 'center',
          sort: 2,
          layout: 'trend-multi',
          flex: true,
          bindings: [
            { xid: '11000103', widget: 'trend-chart', label: 'CO₂浓度', series: 'CO₂浓度', group: 'hvac-co2', color: '#00e676', config: { unit: 'ppm', min: 400, max: 1200, height: '100%' } },
          ],
        },
        {
          code: 'hvac-run',
          name: '机组运行统计',
          zone: 'right',
          sort: 1,
          bindings: [
            { xid: '11000104', widget: 'gauge-panel', label: '机组开机率', unit: '台', config: { max: 4, maxFromSection: 'hvac-ahu', size: 130, decimals: 0 } },
          ],
        },
        {
          code: 'hvac-alarms',
          name: '实时告警',
          zone: 'right',
          sort: 2,
          flex: true,
          bindings: [
            { xid: '_active_alarms_', widget: 'alarm-list', config: { maxItems: 8, filter: 'hvac', refXid: '11' } },
          ],
        },
      ],
    },
  ],
}
