/**
 * 页面 → 数据点 → 组件 绑定配置
 *
 * 每个页面由多个 section（区块）组成，每个 section 包含若干个 binding。
 * binding 将数据点 xid 关联到前端组件，定义显示方式、阈值等。
 *
 * 数据点 xid 对应 zxht_data_point.xid 字段。
 * 真实数据通过 API 查询：POST /api/data-points/values
 */

// ---- 阈值常量 ----
const TEMP_WARNING = 27
const TEMP_ALARM = 30
const HUMIDITY_WARNING_LOW = 35
const HUMIDITY_ALARM_LOW = 25
const LOAD_WARNING = 60
const LOAD_ALARM = 80

// ---- Widget Config 生成工具 ----
const gaugeCfg = (min, max, size = 140, colorStops) => ({
  min, max, size,
  colorStops: colorStops || [
    { pct: 0, color: '#00e676' },
    { pct: 60, color: '#ffc107' },
    { pct: 85, color: '#ff3d4f' }
  ]
})

/** 生成 n 条支路 binding 数组 */
function genBranches(xidPrefix, count, group) {
  const list = []
  for (let i = 1; i <= count; i++) {
    list.push({
      xid: xidPrefix + String(i).padStart(2, '0'),
      widget: 'branch-row',
      label: `回路${i}`,
      group,
    })
  }
  return list
}

/** 生成 n 台精密空调 binding 数组 */
function genAcCards(prefix, count, group, labelPrefix, startUnit = 1) {
  const list = []
  for (let i = 0; i < count; i++) {
    const unitNo = startUnit + i
    const unit = String(unitNo).padStart(2, '0')
    const labelIdx = i + 1
    list.push({
      xid: prefix + unit + '20',          // 开关机状态（运行状态）
      widget: 'ac-card',
      label: `${labelPrefix}${labelIdx}#`,
      group,
      config: {
        powerXid:         prefix + unit + '01',  // 开关机（控制）
        settingTempXid:   prefix + unit + '02',  // 设定回风温度
        settingHumiXid:   prefix + unit + '03',  // 设定回风湿度
        returnTempXid:    prefix + unit + '04',  // 回风温度值
        returnHumiXid:    prefix + unit + '05',  // 回风湿度值
        supplyTempXid:    prefix + unit + '06',  // 送风温度测量值
        supplyHumiXid:    prefix + unit + '07',  // 送风湿度测量值
        fanSpeedXid:      prefix + unit + '08',  // 室内风机转速
        coolingStatusXid: prefix + unit + '23',  // 制冷状态
        heatingStatusXid: prefix + unit + '22',  // 制热状态
        dehumStatusXid:   prefix + unit + '25',  // 除湿状态
        humStatusXid:     prefix + unit + '24',  // 加湿状态
        alarmStatusXid:   prefix + unit + '26',  // 告警状态
      }
    })
  }
  return list
}

// ================================================================
// 导航栏页面列表（供 TopHeader 使用）
// ================================================================
export const navPages = [
  { path: '/',                 code: 'overview',     label: '动环总览' },
  { path: '/cold-aisle/1',    code: 'cold-aisle-1', label: '冷通道1' },
  { path: '/cold-aisle/2',    code: 'cold-aisle-2', label: '冷通道2' },
  { path: '/cold-aisle/3',    code: 'cold-aisle-3', label: '冷通道3' },
  { path: '/power-room',      code: 'power-room',   label: '配电室' },
]

// ================================================================
// 页面配置
// ================================================================
export const pageBindings = {

  // ========== 动环总览 ==========
  overview: {
    name: '动环总览',
    sections: [
      // -- 左栏 --
      {
        code: 'total-power-gauge',
        name: '总功耗',
        zone: 'left',
        sort: 1,
        bindings: [
          {
            xid: '_pdu_total_power_',
            widget: 'gauge-panel',
            label: '实时功率',
            unit: 'kW',
            config: {
              ...gaugeCfg(0, 200, 150),
              pdu1PwrXid: '04060112', pdu2PwrXid: '04060312',
              pdu3PwrXid: '04060512', pdu4PwrXid: '04060712',
            },
            alarmThreshold: 180,
            warningThreshold: 150,
          }
        ]
      },
      {
        code: 'ups-status',
        name: 'UPS 电源状态',
        zone: 'left',
        sort: 2,
        bindings: [
          {
            xid: '_ups_load_agg_',
            widget: 'metric-card',
            label: '负载率',
            unit: '%',
            alarmThreshold: LOAD_ALARM,
            warningThreshold: LOAD_WARNING,
            config: {
              ups1ALoadXid: '04050212', ups1BLoadXid: '04050213', ups1CLoadXid: '04050214',
              ups2ALoadXid: '04050412', ups2BLoadXid: '04050413', ups2CLoadXid: '04050414',
              ups3ALoadXid: '04050612', ups3BLoadXid: '04050613', ups3CLoadXid: '04050614',
            }
          },
          {
            xid: '_ups_bat_agg_',
            widget: 'metric-card',
            label: '电池剩余',
            unit: '%',
            warningThreshold: 30,
            config: {
              ups1BatXid: '04050217',
              ups2BatXid: '04050417',
              ups3BatXid: '04050617',
            }
          },
          {
            xid: '_ups_power_agg_',
            widget: 'metric-card',
            label: '输出功率',
            unit: 'kW',
            config: {
              ups1APwrXid: '04050221', ups1BPwrXid: '04050222', ups1CPwrXid: '04050223',
              ups2APwrXid: '04050421', ups2BPwrXid: '04050422', ups2CPwrXid: '04050423',
              ups3APwrXid: '04050621', ups3BPwrXid: '04050622', ups3CPwrXid: '04050623',
            }
          },
        ]
      },
      {
        code: 'env-overview',
        name: '环境概览',
        zone: 'left',
        sort: 3,
        bindings: [
          {
            xid: '00020002',  // 机房温度最大值
            widget: 'metric-card',
            label: '最大温度',
            unit: '°C',
            alarmThreshold: TEMP_ALARM,
            warningThreshold: TEMP_WARNING,
          },
          {
            xid: '00020001',  // 机房湿度最大值
            widget: 'metric-card',
            label: '最大湿度',
            unit: '%',
          },
        ]
      },

      // -- 中栏 --
      {
        code: 'floor-plan',
        name: '机房区域总览',
        zone: 'center',
        sort: 1,
        // 每个区域：alarm xid 判断状态，temp/humi/online/offline/alarmCount xid 读取设备统计
        bindings: [
          {
            xid: '01040000', widget: 'area-card', label: '冷通道1', group: 'floor-plan',
            config: { type: 'cold-aisle', tempXid: '01022402', temp2Xid: '01022502', humiXid: '01022401', humi2Xid: '01022501', onlineXid: '01040001', offlineXid: '01040002', alarmCountXid: '01040003' }
          },
          {
            xid: '02040000', widget: 'area-card', label: '冷通道2', group: 'floor-plan',
            config: { type: 'cold-aisle', tempXid: '02022602', temp2Xid: '02022702', humiXid: '02022601', humi2Xid: '02022701', onlineXid: '02040001', offlineXid: '02040002', alarmCountXid: '02040003' }
          },
          {
            xid: '03040000', widget: 'area-card', label: '冷通道3', group: 'floor-plan',
            config: { type: 'cold-aisle', tempXid: '03022802', temp2Xid: '03022902', humiXid: '03022801', humi2Xid: '03022901', onlineXid: '03040001', offlineXid: '03040002', alarmCountXid: '03040003' }
          },
          {
            xid: '04040000', widget: 'area-card', label: '配电室',  group: 'floor-plan',
            config: { type: 'power-room', tempXid: '04050220', humiXid: '04050420', onlineXid: '04040001', offlineXid: '04040002', alarmCountXid: '04040003' }
          },
        ]
      },
      {
        code: 'power-trend-24h',
        name: '24h 功率趋势',
        zone: 'center',
        sort: 2,
        bindings: [
          {
            xid: '00060002', widget: 'trend-chart',
            label: '总功率', group: 'overview-power-trend', series: '总功率',
            color: '#ff6b6b', config: { unit: 'kW', min: 0 }
          },
          {
            xid: '00060003', widget: 'trend-chart',
            label: 'IT功率', group: 'overview-power-trend', series: 'IT功率',
            color: '#5dade2', config: { unit: 'kW', min: 0 }
          },
          {
            xid: '04060112', widget: 'trend-chart',
            label: '空调功率', group: 'overview-power-trend', series: '空调功率',
            color: '#00e676', config: { unit: 'kW', min: 0 }
          },
        ]
      },
      {
        code: 'alarm-trend-monthly',
        name: '每日告警趋势',
        zone: 'center',
        sort: 3,
        bindings: [
          {
            xid: '_alarm_trend_',  // 特殊标识：告警统计
            widget: 'trend-chart',
            label: '告警次数',
            unit: '次',
            config: { type: 'bar', color: '#ff3d4f', height: '140px', showArea: false, range: '30d' }
          }
        ]
      },

      // -- 右栏 --
      {
        code: 'pue-monitor',
        name: 'PUE 能效',
        zone: 'right',
        sort: 0,
        bindings: [
          {
            xid: '00060003', widget: 'metric-card',
            label: 'IT负载', unit: 'kW',
            config: { size: 'small' }
          },
          {
            xid: '00060002', widget: 'metric-card',
            label: '总功率', unit: 'kW',
            config: { size: 'small' }
          },
        ]
      },
      {
        code: 'alarm-list',
        name: '实时告警',
        zone: 'right',
        sort: 2,
        bindings: [
          {
            xid: '_active_alarms_',  // 特殊标识：活跃告警列表
            widget: 'alarm-list',
            config: { maxItems: 10, refXid: '0' }
          }
        ]
      },
      {
        code: 'device-online-rate',
        name: '设备在线率',
        zone: 'right',
        sort: 1,
        bindings: [
          {
            xid: 'iot_monitor_device_cnt',
            widget: 'gauge-panel',
            label: '在线率',
            unit: '台',
            config: gaugeCfg(0, 128, 90, [
              { pct: 0, color: '#ff3d4f' },
              { pct: 70, color: '#ffc107' },
              { pct: 90, color: '#00e676' }
            ]),
          }
        ]
      },
    ]
  },

  // ========== 冷通道1 ==========
  'cold-aisle-1': {
    name: '冷通道1',
    sections: [
      // -- 设备统计 --
      {
        code: 'device-stats',
        name: '设备统计',
        zone: 'left',
        sort: 0,
        bindings: [
          { xid: '01040001', widget: 'metric-card', label: '在线', unit: '台', config: { size: 'small' } },
          { xid: '01040002', widget: 'metric-card', label: '离线', unit: '台', config: { size: 'small' } },
          { xid: '01040003', widget: 'metric-card', label: '告警', unit: '个', config: { size: 'small' } },
        ]
      },
      // -- 左栏 --
      {
        code: 'temp-sensors',
        name: '温湿度传感器',
        zone: 'left',
        sort: 1,
        bindings: [
          { xid: '01022402', widget: 'sensor-row', label: '温感-A', config: { showTemp: true, showHumidity: true, humiXid: '01022401' } },
          { xid: '01022502', widget: 'sensor-row', label: '温感-B', config: { showTemp: true, showHumidity: true, humiXid: '01022501' } },
        ]
      },
      {
        code: 'env-safety',
        name: '环境安全传感器',
        zone: 'left',
        sort: 3,
        bindings: [
          { xid: '01013801', widget: 'sensor-row', label: '烟雾探测器-A', alarmThreshold: 50, config: { showValue: true } },
          { xid: '01013901', widget: 'sensor-row', label: '烟雾探测器-B', alarmThreshold: 50, config: { showValue: true } },
          { xid: '01030101', widget: 'sensor-row', label: '水浸传感器-01', alarmThreshold: 1, config: { showValue: true } },
          { xid: '01030201', widget: 'sensor-row', label: '水浸传感器-02', alarmThreshold: 1, config: { showValue: true } },
          { xid: '01031501', widget: 'sensor-row', label: '水浸传感器-15', alarmThreshold: 1, config: { showValue: true } },
          { xid: '01031601', widget: 'sensor-row', label: '水浸传感器-16', alarmThreshold: 1, config: { showValue: true } },
        ]
      },

      // -- 中栏 --
      {
        code: 'ac-group',
        name: '精密空调组',
        zone: 'center',
        sort: 1,
        bindings: genAcCards('0107', 4, 'ac-1', '精密空调1-'),
      },
      {
        code: 'temp-trend',
        name: '24h 温湿度趋势',
        zone: 'center',
        sort: 2,
        bindings: [
          {
            xid: '01022402', widget: 'trend-chart',
            label: '温度', group: 'cold-aisle-1-trend', series: '温度',
            color: '#ff6b6b', config: { unit: '°C', min: 15, max: 35, height: '200px' }
          },
          {
            xid: '01022401', widget: 'trend-chart',
            label: '湿度', group: 'cold-aisle-1-trend', series: '湿度',
            color: '#5dade2', config: { unit: '%RH', min: 30, max: 70, height: '200px' }
          },
        ]
      },

      // -- 右栏 --
      {
        code: 'ac-stats',
        name: '空调运行统计',
        zone: 'right',
        sort: 1,
        bindings: [
          { xid: '_ac_stats_', widget: 'ac-stats', config: { sourceGroup: 'ac-1' } }
        ]
      },
      {
        code: 'pdu-branches',
        name: '精密配电柜',
        zone: 'right',
        sort: 2,
        bindings: genBranches('010801', 36, 'pdu-1'),
      },
      {
        code: 'aisle-alarms',
        name: '通道告警',
        zone: 'left',
        sort: 4,
        bindings: [
          { xid: '_active_alarms_', widget: 'alarm-list', config: { maxItems: 4, filter: 'cold-aisle-1', refXid: '01' } }
        ]
      },
    ]
  },

  // ========== 冷通道2 ==========
  'cold-aisle-2': {
    name: '冷通道2',
    sections: [
      // -- 设备统计 --
      {
        code: 'device-stats',
        name: '设备统计',
        zone: 'left',
        sort: 0,
        bindings: [
          { xid: '02040001', widget: 'metric-card', label: '在线', unit: '台', config: { size: 'small' } },
          { xid: '02040002', widget: 'metric-card', label: '离线', unit: '台', config: { size: 'small' } },
          { xid: '02040003', widget: 'metric-card', label: '告警', unit: '个', config: { size: 'small' } },
        ]
      },
      {
        code: 'temp-sensors',
        name: '温湿度传感器',
        zone: 'left',
        sort: 1,
        bindings: [
          { xid: '02022602', widget: 'sensor-row', label: '温感-A', config: { showTemp: true, showHumidity: true, humiXid: '02022601' } },
          { xid: '02022702', widget: 'sensor-row', label: '温感-B', config: { showTemp: true, showHumidity: true, humiXid: '02022701' } },
        ]
      },
      {
        code: 'env-safety',
        name: '环境安全传感器',
        zone: 'left',
        sort: 3,
        bindings: [
          { xid: '02014001', widget: 'sensor-row', label: '烟雾探测器-A', alarmThreshold: 50, config: { showValue: true } },
          { xid: '02014101', widget: 'sensor-row', label: '烟雾探测器-B', alarmThreshold: 50, config: { showValue: true } },
          { xid: '02030301', widget: 'sensor-row', label: '水浸传感器-03', alarmThreshold: 1, config: { showValue: true } },
          { xid: '02030401', widget: 'sensor-row', label: '水浸传感器-04', alarmThreshold: 1, config: { showValue: true } },
          { xid: '02030501', widget: 'sensor-row', label: '水浸传感器-05', alarmThreshold: 1, config: { showValue: true } },
          { xid: '02031201', widget: 'sensor-row', label: '水浸传感器-12', alarmThreshold: 1, config: { showValue: true } },
          { xid: '02031301', widget: 'sensor-row', label: '水浸传感器-13', alarmThreshold: 1, config: { showValue: true } },
          { xid: '02031401', widget: 'sensor-row', label: '水浸传感器-14', alarmThreshold: 1, config: { showValue: true } },
        ]
      },
      {
        code: 'ac-group',
        name: '精密空调组',
        zone: 'center',
        sort: 1,
        bindings: genAcCards('0207', 6, 'ac-2', '精密空调2-', 5),
      },
      {
        code: 'temp-trend',
        name: '24h 温湿度趋势',
        zone: 'center',
        sort: 2,
        bindings: [
          { xid: '02022602', widget: 'trend-chart', label: '温度', group: 'cold-aisle-2-trend', series: '温度', color: '#ff6b6b', config: { unit: '°C', min: 15, max: 35, height: '200px' } },
          { xid: '02022601', widget: 'trend-chart', label: '湿度', group: 'cold-aisle-2-trend', series: '湿度', color: '#5dade2', config: { unit: '%RH', min: 30, max: 70, height: '200px' } },
        ]
      },
      {
        code: 'ac-stats',
        name: '空调运行统计',
        zone: 'right',
        sort: 1,
        bindings: [{ xid: '_ac_stats_', widget: 'ac-stats', config: { sourceGroup: 'ac-2' } }]
      },
      {
        code: 'pdu-branches',
        name: '精密配电柜',
        zone: 'right',
        sort: 2,
        bindings: genBranches('020801', 84, 'pdu-2'),
      },
      {
        code: 'aisle-alarms',
        name: '通道告警',
        zone: 'left',
        sort: 4,
        bindings: [{ xid: '_active_alarms_', widget: 'alarm-list', config: { maxItems: 4, filter: 'cold-aisle-2', refXid: '02' } }]
      },
    ]
  },

  // ========== 冷通道3 ==========
  'cold-aisle-3': {
    name: '冷通道3',
    sections: [
      // -- 设备统计 --
      {
        code: 'device-stats',
        name: '设备统计',
        zone: 'left',
        sort: 0,
        bindings: [
          { xid: '03040001', widget: 'metric-card', label: '在线', unit: '台', config: { size: 'small' } },
          { xid: '03040002', widget: 'metric-card', label: '离线', unit: '台', config: { size: 'small' } },
          { xid: '03040003', widget: 'metric-card', label: '告警', unit: '个', config: { size: 'small' } },
        ]
      },
      {
        code: 'temp-sensors',
        name: '温湿度传感器',
        zone: 'left',
        sort: 1,
        bindings: [
          { xid: '03022802', widget: 'sensor-row', label: '温感-A', config: { showTemp: true, showHumidity: true, humiXid: '03022801' } },
          { xid: '03022902', widget: 'sensor-row', label: '温感-B', config: { showTemp: true, showHumidity: true, humiXid: '03022901' } },
        ]
      },
      {
        code: 'env-safety',
        name: '环境安全传感器',
        zone: 'left',
        sort: 3,
        bindings: [
          { xid: '03014201', widget: 'sensor-row', label: '烟雾探测器-A', alarmThreshold: 50, config: { showValue: true } },
          { xid: '03014301', widget: 'sensor-row', label: '烟雾探测器-B', alarmThreshold: 50, config: { showValue: true } },
          { xid: '03030601', widget: 'sensor-row', label: '水浸传感器-06', alarmThreshold: 1, config: { showValue: true } },
          { xid: '03030701', widget: 'sensor-row', label: '水浸传感器-07', alarmThreshold: 1, config: { showValue: true } },
          { xid: '03030801', widget: 'sensor-row', label: '水浸传感器-08', alarmThreshold: 1, config: { showValue: true } },
          { xid: '03030901', widget: 'sensor-row', label: '水浸传感器-09', alarmThreshold: 1, config: { showValue: true } },
          { xid: '03031001', widget: 'sensor-row', label: '水浸传感器-10', alarmThreshold: 1, config: { showValue: true } },
          { xid: '03031101', widget: 'sensor-row', label: '水浸传感器-11', alarmThreshold: 1, config: { showValue: true } },
        ]
      },
      {
        code: 'ac-group',
        name: '精密空调组',
        zone: 'center',
        sort: 1,
        bindings: genAcCards('0307', 6, 'ac-3', '精密空调3-', 11),
      },
      {
        code: 'temp-trend',
        name: '24h 温湿度趋势',
        zone: 'center',
        sort: 2,
        bindings: [
          { xid: '03022802', widget: 'trend-chart', label: '温度', group: 'cold-aisle-3-trend', series: '温度', color: '#ff6b6b', config: { unit: '°C', min: 15, max: 35, height: '200px' } },
          { xid: '03022801', widget: 'trend-chart', label: '湿度', group: 'cold-aisle-3-trend', series: '湿度', color: '#5dade2', config: { unit: '%RH', min: 30, max: 70, height: '200px' } },
        ]
      },
      {
        code: 'ac-stats',
        name: '空调运行统计',
        zone: 'right',
        sort: 1,
        bindings: [{ xid: '_ac_stats_', widget: 'ac-stats', config: { sourceGroup: 'ac-3' } }]
      },
      {
        code: 'pdu-branches',
        name: '精密配电柜',
        zone: 'right',
        sort: 2,
        bindings: genBranches('030801', 84, 'pdu-3'),
      },
      {
        code: 'aisle-alarms',
        name: '通道告警',
        zone: 'left',
        sort: 4,
        bindings: [{ xid: '_active_alarms_', widget: 'alarm-list', config: { maxItems: 4, filter: 'cold-aisle-3', refXid: '03' } }]
      },
    ]
  },

  // ========== 配电室 ==========
  'power-room': {
    name: '配电室',
    sections: [
      // -- 设备统计 --
      {
        code: 'device-stats',
        name: '设备统计',
        zone: 'left',
        sort: 0,
        bindings: [
          { xid: '04040001', widget: 'metric-card', label: '在线', unit: '台', config: { size: 'small' } },
          { xid: '04040002', widget: 'metric-card', label: '离线', unit: '台', config: { size: 'small' } },
          { xid: '04040003', widget: 'metric-card', label: '告警', unit: '个', config: { size: 'small' } },
        ]
      },
      // -- 左栏：3台UPS --
      {
        code: 'ups-units',
        name: 'UPS 电源',
        zone: 'left',
        sort: 1,
        bindings: [
          {
            xid: '04050201', widget: 'ups-card', label: 'UPS-1#', group: 'ups-1',
            config: {
              phases: { a: '04050212', b: '04050213', c: '04050214' },  // 三相负载率
              inputV:  '04050201', outputV: '04050205', activePower: '04050221',
              apparentPower: '04050222', pf: '04050224', efficiency: '04050225',
              batVoltage: '04050215', batCurrent: '04050209', batCapacity: '04050217',
              batRemain: '04050218', batTemp: '04050219', envTemp: '04050220',
              freq: '04050208',
            }
          },
          {
            xid: '04050401', widget: 'ups-card', label: 'UPS-2#', group: 'ups-2',
            config: {
              phases: { a: '04050412', b: '04050413', c: '04050414' },  // 三相负载率
              inputV:  '04050401', outputV: '04050405', activePower: '04050421',
              apparentPower: '04050422', pf: '04050424', efficiency: '04050425',
              batVoltage: '04050415', batCurrent: '04050409', batCapacity: '04050417',
              batRemain: '04050418', batTemp: '04050419', envTemp: '04050420',
              freq: '04050408',
            }
          },
          {
            xid: '04050601', widget: 'ups-card', label: 'UPS-3#', group: 'ups-3',
            config: {
              phases: { a: '04050612', b: '04050613', c: '04050614' },  // 三相负载率
              inputV:  '04050601', outputV: '04050605', activePower: '04050621',
              apparentPower: '04050622', pf: '04050624', efficiency: '04050625',
              batVoltage: '04050615', batCurrent: '04050609', batCapacity: '04050617',
              batRemain: '04050618', batTemp: '04050619', envTemp: '04050620',
              freq: '04050608',
            }
          },
        ]
      },

      // -- 中栏：PDU 2x2 网格 --
      {
        code: 'pdu-grid',
        name: '配电柜',
        zone: 'center',
        sort: 1,
        bindings: [
          {
            xid: '04060101', widget: 'pdu-card', label: '配电柜-1#', group: 'pdu-pr-1',
            config: {
              vA: '04060101', vB: '04060102', vC: '04060103',
              activePower: '04060112', reactivePower: '04060113', pf: '04060115',
              energy: '04060119', branches: [],
            }
          },
          {
            xid: '04060301', widget: 'pdu-card', label: '配电柜-2#', group: 'pdu-pr-2',
            config: {
              vA: '04060301', vB: '04060302', vC: '04060303',
              activePower: '04060312', reactivePower: '04060313', pf: '04060315',
              energy: '04060319', branches: [],
            }
          },
          {
            xid: '04060501', widget: 'pdu-card', label: '配电柜-3#', group: 'pdu-pr-3',
            config: {
              vA: '04060501', vB: '04060502', vC: '04060503',
              activePower: '04060512', reactivePower: '04060513', pf: '04060515',
              energy: '04060519', branches: [],
            }
          },
          {
            xid: '04060701', widget: 'pdu-card', label: '配电柜-4#', group: 'pdu-pr-4',
            config: {
              vA: '04060701', vB: '04060702', vC: '04060703',
              activePower: '04060712', reactivePower: '04060713', pf: '04060715',
              energy: '04060719', branches: [],
            }
          },
        ]
      },
      {
        code: 'pdu-trends',
        name: '配电柜有功功率趋势',
        zone: 'center',
        sort: 2,
        bindings: [
          { xid: '04060112', widget: 'trend-chart', label: '配电柜-1#', group: 'pdu-power', series: '配电柜-1#', color: '#ff6b6b', config: { unit: 'kW' } },
          { xid: '04060312', widget: 'trend-chart', label: '配电柜-2#', group: 'pdu-power', series: '配电柜-2#', color: '#5dade2', config: { unit: 'kW' } },
          { xid: '04060512', widget: 'trend-chart', label: '配电柜-3#', group: 'pdu-power', series: '配电柜-3#', color: '#00e676', config: { unit: 'kW' } },
          { xid: '04060712', widget: 'trend-chart', label: '配电柜-4#', group: 'pdu-power', series: '配电柜-4#', color: '#ff9800', config: { unit: 'kW' } },
        ]
      },
      {
        code: 'ups-load-trend',
        name: '24h UPS负载率趋势',
        zone: 'center',
        sort: 3,
        bindings: [
          { xid: '04050212', widget: 'trend-chart', label: 'UPS-1#', group: 'ups-load', series: 'UPS-1#', color: '#ff6b6b', config: { unit: '%' } },
          { xid: '04050412', widget: 'trend-chart', label: 'UPS-2#', group: 'ups-load', series: 'UPS-2#', color: '#5dade2', config: { unit: '%' } },
          { xid: '04050612', widget: 'trend-chart', label: 'UPS-3#', group: 'ups-load', series: 'UPS-3#', color: '#00e676', config: { unit: '%' } },
        ]
      },

      // -- 右栏：告警 --
      {
        code: 'power-alarms',
        name: '配电室告警',
        zone: 'right',
        sort: 1,
        bindings: [
          { xid: '_active_alarms_', widget: 'alarm-list', config: { maxItems: 4, compact: true, filter: 'power-room', refXid: '04' } }
        ]
      },
    ]
  },
}

// ================================================================
// 工具函数
// ================================================================

/**
 * 获取指定页面的配置
 */
export function getPageConfig(pageCode) {
  return pageBindings[pageCode] || null
}

/**
 * 从页面配置中收集所有需要查询的 xid（去重）
 */
export function collectXids(pageCode) {
  const page = pageBindings[pageCode]
  if (!page) return []
  const xids = new Set()
  for (const sec of page.sections) {
    for (const b of sec.bindings) {
      if (b.xid && !b.xid.startsWith('_')) {
        xids.add(b.xid)
      }
      // 复合组件（如 ups-card）的子 xid
      if (b.config) {
        const cfg = b.config
        for (const key of Object.keys(cfg)) {
          if (Array.isArray(cfg[key])) {
            cfg[key].forEach(v => { if (typeof v === 'string' && !v.startsWith('_')) xids.add(v) })
          } else if (typeof cfg[key] === 'string' && !cfg[key].startsWith('_')) {
            xids.add(cfg[key])
          } else if (typeof cfg[key] === 'object') {
            for (const v of Object.values(cfg[key])) {
              if (typeof v === 'string' && !v.startsWith('_')) xids.add(v)
            }
          }
        }
      }
    }
  }
  return [...xids]
}

/**
 * 将 sections 按 zone 分组
 */
export function sectionsByZone(pageCode) {
  const page = pageBindings[pageCode]
  if (!page) return { left: [], center: [], right: [] }
  const groups = { left: [], center: [], right: [] }
  for (const sec of page.sections) {
    (groups[sec.zone] || groups.center).push(sec)
  }
  for (const key of Object.keys(groups)) {
    groups[key].sort((a, b) => a.sort - b.sort)
  }
  return groups
}
