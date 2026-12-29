/**
 * 网络机房动环系统
 *
 * 默认 xid 来自网络机房 SNMP 全量点表（已由服务端导入并按 xid 提供数据）：
 *   DAM 开关量模块：08110100（通讯）、08120103/08120203（烟感）、08030103/08030203（漏水）
 *   UPS 主机：08050100（通讯），08050101~08050139 为摘要/遥测点
 *   UPS 输出电量仪：08130100（通讯），08130101~08130129 为电参/电度
 *   事件统计：08000001（通讯）+ 08000002~08000010
 *   系统时间：08000011（通讯）+ 08000012~08000024
 *
 * 说明：
 * - 烟雾 / 漏水 / UPS / 空调 / 温湿度 / 氢气设备通过 deviceList 管理，可在系统配置页动态增删；
 *   点表中没有空调/温湿度/氢气设备点时，保留兼容区块，新增设备后在配置页填入实际 xid。
 * - 烟雾传感器 / 漏水传感器合并到“机房环境安全”面板内展示。
 * - 新增设备默认 xid 留空，需在系统配置页填写后才能保存。
 */

const pad2 = n => String(n).padStart(2, '0')

/** 按设备前缀生成 UPS 摘要配置（相对点号按点表固定） */
function makeUpsConfig(prefix = '080501') {
  return {
    inputAbVoltageXid: `${prefix}01`,
    inputBcVoltageXid: `${prefix}02`,
    inputCaVoltageXid: `${prefix}03`,
    outputAbVoltageXid: `${prefix}11`,
    outputBcVoltageXid: `${prefix}12`,
    outputCaVoltageXid: `${prefix}13`,
    outputAActiveXid: `${prefix}21`,
    outputBActiveXid: `${prefix}22`,
    outputCActiveXid: `${prefix}23`,
    outputALoadXid: `${prefix}24`,
    outputBLoadXid: `${prefix}25`,
    outputCLoadXid: `${prefix}26`,
    envTempXid: `${prefix}27`,
    batteryTempXid: `${prefix}32`,
    batteryBackupXid: `${prefix}33`,
    batteryCapacityXid: `${prefix}34`,
  }
}

function makeUpsXids(seq) {
  if (seq === 1) {
    return { xid: '08050100', config: makeUpsConfig('080501') }
  }
  const prefix = `1409${pad2(seq)}`
  return { xid: `${prefix}00`, config: makeUpsConfig(prefix) }
}

function makeAcXids(seq) {
  const prefix = `1406${pad2(seq)}`
  return {
    xid: `${prefix}01`,
    config: {
      returnTempXid: `${prefix}02`,
      supplyTempXid: `${prefix}03`,
      setTempXid: `${prefix}04`,
      humidityXid: `${prefix}05`,
      alarmXid: `${prefix}06`,
    },
  }
}

function makeThXids(seq) {
  const prefix = `1407${pad2(seq)}`
  return {
    xid: `${prefix}01`,
    config: {
      tempXid: `${prefix}02`,
      humidityXid: `${prefix}03`,
    },
  }
}

function makeH2Xids(seq) {
  const prefix = `1408${pad2(seq)}`
  return {
    xid: `${prefix}01`,
    config: { h2Xid: `${prefix}02` },
  }
}

function makeBoolCardConfig() {
  return { normalText: '正常', alarmText: '报警', offlineText: '离线', compact: false }
}

function makeSmokeXids(seq) {
  const xid = seq === 1 ? '08120103' : seq === 2 ? '08120203' : `1410${pad2(seq)}01`
  return { xid, config: makeBoolCardConfig() }
}

function makeLeakXids(seq) {
  const xid = seq === 1 ? '08030103' : seq === 2 ? '08030203' : `1411${pad2(seq)}01`
  return { xid, config: makeBoolCardConfig() }
}

const upsDeviceList = {
  addLabel: '添加 UPS 主机',
  unit: '台',
  widget: 'network-ups-card',
  group: 'network-ups',
  labelPrefix: 'UPS 主机 ',
  labelSuffix: '#',
  makeXids: makeUpsXids,
  extractSeq(device) {
    const xid = String(device?.xid || '')
    if (xid === '08050100') return 1
    const m = xid.match(/^1409(\d{2})00$/)
    return m ? Number(m[1]) : 0
  },
}

const acDeviceList = {
  addLabel: '添加空调',
  unit: '台',
  widget: 'network-ac-card',
  group: 'network-ac',
  labelPrefix: '空调 ',
  labelSuffix: '#',
  makeXids: makeAcXids,
  extractSeq(device) {
    const m = String(device?.xid || '').match(/^1406(\d{2})01$/)
    return m ? Number(m[1]) : 0
  },
}

const thDeviceList = {
  addLabel: '添加温湿度传感器',
  unit: '个',
  widget: 'network-th-card',
  group: 'network-th',
  labelPrefix: '温湿度传感器 ',
  labelSuffix: '#',
  makeXids: makeThXids,
  extractSeq(device) {
    const m = String(device?.xid || '').match(/^1407(\d{2})01$/)
    return m ? Number(m[1]) : 0
  },
}

const h2DeviceList = {
  addLabel: '添加氢气传感器',
  unit: '个',
  widget: 'network-h2-card',
  group: 'network-h2',
  labelPrefix: '氢气传感器 ',
  labelSuffix: '#',
  makeXids: makeH2Xids,
  extractSeq(device) {
    const m = String(device?.xid || '').match(/^1408(\d{2})01$/)
    return m ? Number(m[1]) : 0
  },
}

const smokeDeviceList = {
  addLabel: '添加烟雾传感器',
  unit: '个',
  widget: 'bool-status-card',
  group: 'network-smoke',
  labelPrefix: '烟雾传感器 ',
  labelSuffix: '#',
  makeXids: makeSmokeXids,
  extractSeq(device) {
    const xid = String(device?.xid || '')
    if (xid === '08120103') return 1
    if (xid === '08120203') return 2
    const m = xid.match(/^1410(\d{2})01$/)
    return m ? Number(m[1]) : 0
  },
}

const leakDeviceList = {
  addLabel: '添加漏水传感器',
  unit: '个',
  widget: 'bool-status-card',
  group: 'network-leak',
  labelPrefix: '漏水传感器 ',
  labelSuffix: '#',
  makeXids: makeLeakXids,
  extractSeq(device) {
    const xid = String(device?.xid || '')
    if (xid === '08030103') return 1
    if (xid === '08030203') return 2
    const m = xid.match(/^1411(\d{2})01$/)
    return m ? Number(m[1]) : 0
  },
}

const upsDefault = makeUpsXids(1)
const acDefault = makeAcXids(1)
const thDefault = makeThXids(1)
const h2Default = makeH2Xids(1)

const meterConfig = {
  // 相电压 / 线电压
  phaseAVoltageXid: '08130101',
  phaseBVoltageXid: '08130102',
  phaseCVoltageXid: '08130103',
  lineAbVoltageXid: '08130104',
  lineBcVoltageXid: '08130105',
  lineCaVoltageXid: '08130106',
  // 电流
  currentAXid: '08130107',
  currentBXid: '08130108',
  currentCXid: '08130109',
  // 有功功率
  activeAXid: '08130110',
  activeBXid: '08130111',
  activeCXid: '08130112',
  totalActiveXid: '08130113',
  // 无功功率
  reactiveAXid: '08130114',
  reactiveBXid: '08130115',
  reactiveCXid: '08130116',
  totalReactiveXid: '08130117',
  // 功率因数
  pfAXid: '08130118',
  pfBXid: '08130119',
  pfCXid: '08130120',
  // 视在功率
  apparentAXid: '08130121',
  apparentBXid: '08130122',
  apparentCXid: '08130123',
  totalApparentXid: '08130124',
  freqXid: '08130125',
  // 电度
  activeEnergyInXid: '08130126',
  activeEnergyOutXid: '08130127',
  reactiveEnergyInXid: '08130128',
  reactiveEnergyOutXid: '08130129',
}

const smokeDefaultBindings = [
  { xid: '08120103', widget: 'bool-status-card', label: 'UPS间烟感', group: 'network-smoke', config: makeBoolCardConfig() },
  { xid: '08120203', widget: 'bool-status-card', label: '网络机房烟感', group: 'network-smoke', config: makeBoolCardConfig() },
]

const leakDefaultBindings = [
  { xid: '08030103', widget: 'bool-status-card', label: 'UPS间漏水', group: 'network-leak', config: makeBoolCardConfig() },
  { xid: '08030203', widget: 'bool-status-card', label: '网络机房漏水', group: 'network-leak', config: makeBoolCardConfig() },
]

const eventConfig = {
  alarmPointsXid: '08000002',
  offlineDevicesXid: '08000003',
  alarmRoomsXid: '08000004',
  generalAlarmXid: '08000005',
  importantAlarmXid: '08000006',
  seriousAlarmXid: '08000007',
  urgentAlarmXid: '08000008',
  alarmDevicesXid: '08000009',
  totalDevicesXid: '08000010',
}

const systemConfig = {
  yearXid: '08000012',
  monthXid: '08000013',
  dayXid: '08000014',
  hourXid: '08000015',
  minuteXid: '08000016',
  secondXid: '08000017',
  weekdayXid: '08000018',
  smsSentXid: '08000019',
  networkAlarmSentXid: '08000020',
  smsGatewayCountXid: '08000021',
  emailSentXid: '08000022',
  simBalanceXid: '08000023',
  signalStrengthXid: '08000024',
}

export default {
  code: 'network-room',
  pages: [
    {
      code: 'network-room',
      name: '网络机房动环系统',
      columns: '360px 1fr 380px',
      sections: [
        {
          code: 'network-env',
          name: '机房环境安全',
          zone: 'left',
          sort: 1,
          layout: 'grid',
          gridCols: 1,
          flex: true,
          bindings: [],
        },
        {
          code: 'network-smoke-sensors',
          name: '烟雾传感器',
          zone: 'left',
          sort: 2,
          mergedInto: 'network-env',
          layout: 'grid',
          gridMinWidth: 260,
          deviceList: smokeDeviceList,
          bindings: smokeDefaultBindings,
        },
        {
          code: 'network-leak-sensors',
          name: '漏水传感器',
          zone: 'left',
          sort: 3,
          mergedInto: 'network-env',
          layout: 'grid',
          gridMinWidth: 260,
          deviceList: leakDeviceList,
          bindings: leakDefaultBindings,
        },
        {
          code: 'network-th-sensors',
          name: '温湿度传感器',
          zone: 'left',
          sort: 4,
          mergedInto: 'network-env',
          layout: 'grid',
          gridMinWidth: 260,
          deviceList: thDeviceList,
          bindings: [
            {
              xid: thDefault.xid,
              widget: 'network-th-card',
              label: '温湿度传感器 1#',
              group: 'network-th',
              config: thDefault.config,
            },
          ],
        },
        {
          code: 'network-h2-sensors',
          name: '氢气传感器',
          zone: 'left',
          sort: 5,
          mergedInto: 'network-env',
          layout: 'grid',
          gridMinWidth: 260,
          deviceList: h2DeviceList,
          bindings: [
            {
              xid: h2Default.xid,
              widget: 'network-h2-card',
              label: '氢气传感器 1#',
              group: 'network-h2',
              config: h2Default.config,
            },
          ],
        },
        {
          code: 'network-ups',
          name: 'UPS 主机',
          zone: 'center',
          sort: 1,
          layout: 'grid',
          gridMinWidth: 380,
          maxHeight: '360px',
          deviceList: upsDeviceList,
          bindings: [
            {
              xid: upsDefault.xid,
              widget: 'network-ups-card',
              label: 'UPS 主机',
              group: 'network-ups',
              config: upsDefault.config,
            },
          ],
        },
        {
          code: 'network-ac',
          name: '空调设备',
          zone: 'center',
          sort: 2,
          layout: 'grid',
          gridMinWidth: 300,
          maxHeight: '260px',
          deviceList: acDeviceList,
          bindings: [
            {
              xid: acDefault.xid,
              widget: 'network-ac-card',
              label: '空调 1#',
              group: 'network-ac',
              config: acDefault.config,
            },
          ],
        },
        {
          code: 'network-meter',
          name: 'UPS 输出电量仪',
          zone: 'center',
          sort: 3,
          bindings: [
            {
              xid: '08130100',
              widget: 'network-meter-card',
              label: 'UPS 输出电量仪',
              group: 'network-meter',
              config: meterConfig,
            },
          ],
        },
        {
          code: 'network-power-trend',
          name: '24h UPS 输出功率趋势',
          zone: 'center',
          sort: 4,
          layout: 'trend-multi',
          flex: true,
          bindings: [
            {
              xid: '08130113',
              widget: 'trend-chart',
              label: 'UPS 输出有功功率',
              series: 'UPS 功率',
              group: 'network-ups-power',
              color: '#00d4ff',
              config: { unit: 'kW', min: 0, height: '100%', range: '24h', splitNumber: 3 },
            },
          ],
        },
        {
          code: 'network-events',
          name: '事件信息',
          zone: 'right',
          sort: 1,
          bindings: [
            {
              xid: '08000001',
              widget: 'network-event-card',
              label: '事件信息',
              group: 'network-events',
              config: eventConfig,
            },
          ],
        },
        {
          code: 'network-system',
          name: '系统信息',
          zone: 'right',
          sort: 2,
          bindings: [
            {
              xid: '08000011',
              widget: 'network-platform-card',
              label: '系统信息',
              group: 'network-system',
              config: systemConfig,
            },
          ],
        },
        {
          code: 'network-alarms',
          name: '实时告警',
          zone: 'right',
          sort: 3,
          flex: true,
          bindings: [
            {
              xid: '_active_alarms_',
              widget: 'alarm-list',
              group: 'network-alarms',
              config: { maxItems: 8, filter: 'network-room', refXid: '14' },
            },
          ],
        },
      ],
    },
  ],
}
