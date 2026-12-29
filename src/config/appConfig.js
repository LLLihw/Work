/**
 * 运行时应用配置（来源：/config.json / 登录后由 loadConfig 写入）
 *
 * 展示页面的绑点配置也保存在这里（config.bindings），
 * 由 src/config/registry.js 在生成页面配置时合并覆盖内置默认值。
 */
import { ref } from 'vue'
import { building as defaultBuilding } from './building.js'

const config = ref({})
const configVersion = ref(0)
let loaded = false

export function getAppConfig() {
  return config.value
}

export function setAppConfig(cfg) {
  config.value = cfg || {}
  loaded = true
  configVersion.value++
}

export function isAppConfigLoaded() {
  return loaded
}

export function getConfigRevision() {
  return configVersion.value
}

/** 登录前公开的品牌信息（/public-config.json） */
export function setPublicConfigInfo(info) {
  if (!info || typeof info !== 'object') return
  const cur = config.value || {}
  const next = { ...cur }
  if (info.brand != null) next.brand = info.brand
  if (info.building != null) next.building = info.building
  if (info.title != null) next.title = info.title
  config.value = next
  configVersion.value++
}

export function getBrandConfig() {
  const b = (config.value && config.value.brand) || {}
  return {
    title: b.title || config.value?.title || defaultBuilding.title || '楼宇综合监控平台',
    logo: b.logo || '',
    icon: b.icon || '',
  }
}

export function getBuildingConfig() {
  const b = config.value && config.value.building
  if (b && typeof b === 'object') {
    return {
      name: b.name || defaultBuilding.name,
      title: b.title || defaultBuilding.title,
    }
  }
  return { ...defaultBuilding }
}
