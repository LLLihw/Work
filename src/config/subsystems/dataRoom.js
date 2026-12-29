/**
 * 数据机房动环系统
 *
 * 当前阶段仅接入温湿度传感器（占位演示 xid，真实点表确定后在系统配置页改绑）：
 *   温湿度传感器 NN：1412NN01（设备状态）、1412NN02（温度）、1412NN03（湿度）
 * 默认 2 台：温湿度传感器 1# / 2#。
 *
 * 页面：左栏环境概览（设备总数/在线数量/平均温度/平均湿度），
 *       中栏温湿度传感器多设备卡片 + 24h 温湿度趋势，
 *       右栏实时告警（refXid 暂不绑定，后续绑定温湿度检测点）。
 * 设备支持在系统配置页动态新增/删除/改绑，新增设备 xid 默认留空。
 */

const pad2 = n => String(n).padStart(2, '0')

function makeThXids(seq) {
  const prefix = `1412${pad2(seq)}`
  return {
    xid: `${prefix}01`,
    config: {
      tempXid: `${prefix}02`,
      humidityXid: `${prefix}03`,
    },
  }
}

const thDeviceList = {
  addLabel: '添加温湿度传感器',
  unit: '个',
  widget: 'network-th-card',
  group: 'datacenter-th',
  labelPrefix: '温湿度传感器 ',
  labelSuffix: '#',
  makeXids: makeThXids,
  extractSeq(device) {
    const m = String(device?.xid || '').match(/^1412(\d{2})01$/)
    return m ? Number(m[1]) : 0
  },
}

const thDefaults = [makeThXids(1), makeThXids(2)]

const thBindings = thDefaults.map((item, index) => ({
  xid: item.xid,
  widget: 'network-th-card',
  label: `温湿度传感器 ${index + 1}#`,
  group: 'datacenter-th',
  config: item.config,
}))

export default {
  code: 'datacenter',
  pages: [
    {
      code: 'datacenter',
      name: '数据机房动环系统',
      columns: '340px 1fr 360px',
      sections: [
        {
          code: 'datacenter-summary',
          name: '环境概览',
          zone: 'left',
          sort: 1,
          layout: 'widgets',
          flex: true,
          stretch: true,
          bindings: [
            {
              xid: '_datacenter_summary_',
              widget: 'datacenter-summary-card',
              label: '环境概览',
              group: 'datacenter-summary',
              config: { sourceWidget: 'network-th-card' },
            },
          ],
        },
        {
          code: 'datacenter-th-sensors',
          name: '温湿度传感器',
          zone: 'center',
          sort: 1,
          layout: 'grid',
          gridMinWidth: 300,
          deviceList: thDeviceList,
          bindings: thBindings,
        },
        {
          code: 'datacenter-th-trend',
          name: '24h 温湿度趋势',
          zone: 'center',
          sort: 2,
          layout: 'trend-dual',
          flex: true,
          bindings: [
            {
              xid: '14120102',
              widget: 'trend-chart',
              label: '温度',
              series: '温度',
              group: 'datacenter-trend',
              color: '#ff9f43',
              config: { unit: '°C', min: 0, height: '100%', range: '24h', splitNumber: 3 },
            },
            {
              xid: '14120103',
              widget: 'trend-chart',
              label: '湿度',
              series: '湿度',
              group: 'datacenter-trend',
              color: '#00d4ff',
              config: { unit: '%RH', min: 0, max: 100, height: '100%', range: '24h', splitNumber: 3 },
            },
          ],
        },
        {
          code: 'datacenter-alarms',
          name: '实时告警',
          zone: 'right',
          sort: 1,
          flex: true,
          bindings: [
            {
              xid: '_active_alarms_',
              widget: 'alarm-list',
              label: '实时告警',
              group: 'datacenter-alarms',
              config: { maxItems: 8, filter: 'datacenter', refXid: '' },
            },
          ],
        },
      ],
    },
  ],
}
