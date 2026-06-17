import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  base: './',  // 相对路径，适配 pkg 打包后的任意部署位置
  build: {
    target: 'chrome80',   // 兼容 Android 5.1.1 Chrome 80（JS 语法降级）
  },
})
