import { createApp } from 'vue'
import './styles/global.css'
import App from './App.vue'
import router from './router'
import { loadConfig } from './api'
import { fmtVal } from './utils/format'

async function bootstrap() {
  await loadConfig()
  const app = createApp(App)
  app.config.globalProperties.$fmtVal = fmtVal
  app.use(router)
  app.mount('#app')
}

bootstrap()
