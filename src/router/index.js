import { createRouter, createWebHashHistory } from 'vue-router'
import DashboardPage from '../views/DashboardPage.vue'
import SubsystemView from '../views/SubsystemView.vue'
import Login from '../views/Login.vue'
import ConfigView from '../views/ConfigView.vue'
import { loadConfig } from '../api'
import { isLoggedIn, isSysAdmin, verifySession, clearSession } from '../store/auth'

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: Login,
    meta: { title: '登录', public: true }
  },
  {
    path: '/config',
    name: 'Config',
    component: ConfigView,
    meta: { title: '系统配置', role: 'sysadmin' }
  },
  // 楼宇总览（新首页）
  {
    path: '/',
    name: 'BuildingOverview',
    component: DashboardPage,
    props: { pageCode: 'building-overview' },
    meta: { title: '楼宇总览', pageCode: 'building-overview' }
  },
  // 子系统页面（由子系统配置决定渲染内容）
  {
    path: '/subsystem/:code',
    name: 'Subsystem',
    component: SubsystemView,
    meta: { title: '子系统' }
  },
  // ---- 旧版数据中心动环页面已被网络机房动环系统替换，旧地址保留兼容跳转 ----
  {
    path: '/overview',
    name: 'LegacyOverview',
    redirect: '/subsystem/network-room'
  },
  {
    path: '/cold-aisle/:id',
    name: 'LegacyColdAisle',
    redirect: '/subsystem/network-room'
  },
  {
    path: '/power-room',
    name: 'LegacyPowerRoom',
    redirect: '/subsystem/network-room'
  },
  // 未知路由回到楼宇总览
  {
    path: '/:pathMatch(.*)*',
    redirect: '/'
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

function loginTarget(to) {
  const redirect = to.fullPath && to.fullPath !== '/' && !to.fullPath.startsWith('/login')
    ? to.fullPath
    : undefined
  return { path: '/login', query: redirect ? { redirect } : {} }
}

router.beforeEach(async (to) => {
  if (to.meta.public) return true

  if (!isLoggedIn()) return loginTarget(to)

  const v = await verifySession()
  if (!v.ok) return loginTarget(to)

  if (to.meta.role === 'sysadmin' && !isSysAdmin()) {
    return { path: '/' }
  }

  try {
    await loadConfig()
  } catch (e) {
    if (e.status === 401) {
      clearSession()
      return loginTarget(to)
    }
    console.warn('[router] 配置加载失败，使用内置默认配置:', e.message)
  }
  return true
})

export default router
