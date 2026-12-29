/**
 * 楼宇级场景配置
 *
 * building           页头展示的楼宇信息
 * subsystemCatalog   该楼宇的子系统清单（order 越小越靠前）
 *   status = 'ready'    已接入页面（还需在 registry.js 中注册对应模块）
 *   status = 'planned'  规划中，仅做展示，不生成路由/标签
 *
 * 适配其他楼宇场景时，主要修改这里、registry.js 的模块注册，以及各子系统模块。
 */
export const building = {
  name: '示范楼宇',
  title: '楼宇综合监控平台',
}

export const subsystemCatalog = [
  { code: 'power', name: '变配电监控系统', order: 1, icon: '电', status: 'planned' },
  { code: 'hvac', name: '公共区暖通自控系统', order: 2, icon: '暖', status: 'ready' },
  { code: 'hvac-group', name: '暖通群控系统', order: 3, icon: '群', status: 'planned' },
  { code: 'boiler', name: '蒸汽锅炉系统', order: 4, icon: '炉', status: 'ready' },
  { code: 'vrf', name: '公共区多联机系统', order: 5, icon: '机', status: 'planned' },
  { code: 'elevator', name: '电梯系统', order: 6, icon: '梯', status: 'planned' },
  { code: 'datacenter', name: '数据机房动环系统', order: 7, icon: '房', status: 'ready' },
  { code: 'network-room', name: '网络机房动环系统', order: 8, icon: '网', status: 'ready' },
  { code: 'lighting', name: '智能照明系统', order: 9, icon: '灯', status: 'ready' },
]
