/**
 * 配置注册表：把子系统模块合并成统一的页面配置表
 *
 * - 子系统模块：src/config/subsystems/*.js（每个模块导出 code + pages）
 *
 * 新增子系统：在 subsystems/ 下新增模块，并在下面的 subsystemModules 中注册。
 *
 * 运行时的绑点覆盖来自 config.json 的 bindings 字段（由配置页面保存）：
 *   bindings[pageCode].sections[sectionCode].bindings[index] = { xid?, config? }
 * getPageConfig() 会把覆盖深合并到内置默认配置上。
 */
import { building, subsystemCatalog } from './building.js'
import hvac from './subsystems/hvac.js'
import boiler from './subsystems/boiler.js'
import lighting from './subsystems/lighting.js'
import networkRoom from './subsystems/networkRoom.js'
import dataRoom from './subsystems/dataRoom.js'
import { buildingOverviewPage } from './subsystems/buildingOverview.js'
import { getAppConfig } from './appConfig.js'
import { deepClone, applyOverridesToPage } from '../utils/bindingConfig.js'
import {
  applyDeviceOverridesToPage,
  applyDerivedDeviceConfig,
} from '../utils/deviceConfig.js'

// 当前场景已接入的子系统模块
const subsystemModules = [hvac, boiler, lighting, networkRoom, dataRoom]

const moduleByCode = new Map(subsystemModules.map(m => [m.code, m]))

/** 已接入（ready 且有模块）的子系统，按配置 order 排序 */
export const subsystems = subsystemCatalog
  .filter(c => c.status === 'ready' && moduleByCode.has(c.code))
  .map(c => {
    const mod = moduleByCode.get(c.code)
    const pages = (mod.pages || []).map(p => ({ ...p, subsystem: c.code }))
    return { ...c, pages, defaultPage: pages[0]?.code || null }
  })
  .sort((a, b) => a.order - b.order)

/** 规划中的子系统（尚未接入页面） */
export const plannedSubsystems = subsystemCatalog
  .filter(c => !subsystems.some(s => s.code === c.code))
  .sort((a, b) => a.order - b.order)

// 页面配置表：子系统页面 + 楼宇总览
const subsystemPages = {}
for (const s of subsystems) {
  for (const p of s.pages) subsystemPages[p.code] = p
}
subsystemPages[buildingOverviewPage.code] = buildingOverviewPage

export const pageBindings = { ...subsystemPages }

/** 内置默认页面配置（不含运行时覆盖） */
export function getBasePageConfig(code) {
  return pageBindings[code] || null
}

/** 生效页面配置：内置默认 + 设备列表覆盖 + bindings 绑点覆盖 + 动态设备数量配置 */
export function getPageConfig(code) {
  const base = pageBindings[code]
  if (!base) return null
  const page = deepClone(base)
  const appCfg = getAppConfig()
  const pageDevices = appCfg && appCfg.devices && appCfg.devices[code]
  if (pageDevices) applyDeviceOverridesToPage(page, pageDevices)
  const overrides = appCfg && appCfg.bindings && appCfg.bindings[code]
  if (overrides) applyOverridesToPage(page, overrides)
  applyDerivedDeviceConfig(page)
  return page
}

export function getSubsystemByCode(code) {
  return subsystems.find(s => s.code === code) || null
}

export function getSubsystemNav() {
  return subsystems.map(s => ({
    path: `/subsystem/${s.code}`,
    code: s.code,
    label: s.name,
    icon: s.icon,
  }))
}

export { building, subsystemCatalog }
