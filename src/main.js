import { createApp } from 'vue'
import './styles/global.css'
import App from './App.vue'
import router from './router'
import { loadConfig, loadPublicConfig } from './api'
import { fmtVal } from './utils/format'
import { getBrandConfig } from './config/appConfig'
import { isLoggedIn } from './store/auth'

async function bootstrap() {
  // 公开的品牌信息（登录页用）
  await loadPublicConfig()
  // 已登录则预先加载运行时配置（含绑点覆盖）
  if (isLoggedIn()) {
    try {
      await loadConfig(true)
    } catch (e) {
      console.warn('[main] 配置预加载失败:', e.message)
    }
  }
  const brand = getBrandConfig()
  document.title = brand.title || '楼宇综合监控平台'

  const app = createApp(App)
  app.config.globalProperties.$fmtVal = fmtVal
  app.use(router)
  app.mount('#app')
}

bootstrap()
