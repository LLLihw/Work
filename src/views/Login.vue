<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { login, getRemembered, getAutoLogin } from '../store/auth'
import { getBrandConfig } from '../config/appConfig'
import { loadConfig } from '../api'

const route = useRoute()
const router = useRouter()

const brand = computed(() => getBrandConfig())

const username = ref('')
const password = ref('')
const remember = ref(false)
const autoLogin = ref(false)
const loading = ref(false)
const errorMsg = ref('')
const showPassword = ref(false)
const countdown = ref(0)
let timer = null
let autoTried = false

function applyRemembered() {
  const rem = getRemembered()
  if (rem && rem.username) {
    username.value = rem.username
    password.value = rem.password || ''
    remember.value = true
    autoLogin.value = getAutoLogin()
  }
}

function startCountdown(seconds) {
  countdown.value = seconds
  if (timer) clearInterval(timer)
  timer = setInterval(() => {
    countdown.value -= 1
    if (countdown.value <= 0) {
      clearInterval(timer)
      timer = null
      countdown.value = 0
      if (!loading.value && !autoTried) {
        autoTried = true
        doLogin()
      }
    }
  }, 1000)
}

async function doLogin() {
  if (loading.value) return
  errorMsg.value = ''
  if (!username.value.trim()) {
    errorMsg.value = '请输入用户名'
    return
  }
  if (!password.value) {
    errorMsg.value = '请输入密码'
    return
  }
  loading.value = true
  try {
    const r = await login(username.value.trim(), password.value, remember.value, autoLogin.value)
    if (!r.ok) {
      errorMsg.value = r.msg || '用户名或密码错误'
      loading.value = false
      return
    }
    try {
      await loadConfig(true)
    } catch (e) {
      errorMsg.value = e.message || '配置加载失败'
      loading.value = false
      return
    }
    const raw = route.query.redirect
    const redirect = (typeof raw === 'string' && raw && !raw.startsWith('/login')) ? raw : '/'
    loading.value = false
    router.replace(redirect)
  } catch (e) {
    errorMsg.value = e.message || '登录失败，请稍后重试'
    loading.value = false
  }
}

function onKeydown(e) {
  if (e.key === 'Enter') {
    if (timer) {
      clearInterval(timer)
      timer = null
      countdown.value = 0
    }
    doLogin()
  }
}

onMounted(() => {
  applyRemembered()
  if (autoLogin.value && remember.value && username.value && password.value) {
    startCountdown(5)
  }
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
})
</script>

<template>
  <div class="login-page">
    <div class="login-bg-grid"></div>
    <div class="login-panel">
      <div class="login-brand">
        <div class="login-logo">楼</div>
        <div class="login-titles">
          <h1>{{ brand.title }}</h1>
          <p>Building Integrated Monitoring System</p>
        </div>
      </div>

      <div class="login-form" @keydown="onKeydown">
        <div class="login-field">
          <label>用户名</label>
          <input
            v-model="username"
            type="text"
            placeholder="请输入用户名"
            autocomplete="username"
            :disabled="loading"
          />
        </div>

        <div class="login-field">
          <label>密码</label>
          <div class="login-password">
            <input
              v-model="password"
              :type="showPassword ? 'text' : 'password'"
              placeholder="请输入密码"
              autocomplete="current-password"
              :disabled="loading"
            />
            <button type="button" class="eye-btn" @click="showPassword = !showPassword">
              {{ showPassword ? '隐藏' : '显示' }}
            </button>
          </div>
        </div>

        <div class="login-options">
          <label class="login-check">
            <input v-model="remember" type="checkbox" :disabled="loading" />
            <span>记住密码</span>
          </label>
          <label class="login-check">
            <input v-model="autoLogin" type="checkbox" :disabled="loading || !remember" />
            <span>自动登录</span>
          </label>
        </div>

        <div v-if="errorMsg" class="login-error">{{ errorMsg }}</div>

        <button class="login-btn" type="button" :disabled="loading" @click="doLogin">
          {{ loading ? '登录中...' : (countdown > 0 ? `${countdown} 秒后自动登录` : '登 录') }}
        </button>

        <p class="login-hint">默认管理员账号：admin / 123456（部署后请在配置文件中修改）</p>
      </div>
    </div>
  </div>
</template>

<style scoped>
.login-page {
  position: relative;
  width: 100%;
  min-height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  padding: 24px;
  box-sizing: border-box;
}
.login-bg-grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(31, 103, 180, 0.12) 1px, transparent 1px),
    linear-gradient(90deg, rgba(31, 103, 180, 0.12) 1px, transparent 1px);
  background-size: 48px 48px;
  mask-image: radial-gradient(ellipse at center, #000 20%, transparent 75%);
  pointer-events: none;
}
.login-panel {
  position: relative;
  width: 460px;
  max-width: 100%;
  padding: 38px 40px 30px;
  background: linear-gradient(180deg, rgba(10, 29, 52, 0.96), rgba(6, 19, 36, 0.98));
  border: 1px solid var(--border-color);
  border-radius: 10px;
  box-shadow: 0 24px 80px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(50, 150, 255, 0.05) inset;
}
.login-panel::before {
  content: '';
  position: absolute;
  left: 0; right: 0; top: 0;
  height: 2px;
  background: linear-gradient(90deg, transparent, var(--accent-color), transparent);
}
.login-brand {
  display: flex;
  align-items: center;
  margin-bottom: 30px;
}
.login-logo {
  width: 52px;
  height: 52px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: linear-gradient(135deg, rgba(35, 146, 255, 0.24), rgba(16, 82, 170, 0.16));
  border: 1px solid rgba(60, 160, 255, 0.35);
  color: var(--text-accent);
  font-size: 26px;
  font-weight: 700;
  margin-right: 14px;
}
.login-titles h1 {
  margin: 0;
  font-size: 22px;
  letter-spacing: 2px;
  color: var(--text-primary);
  font-weight: 600;
}
.login-titles p {
  margin: 5px 0 0;
  font-size: 11px;
  letter-spacing: 1px;
  color: var(--text-muted);
  text-transform: uppercase;
}
.login-field {
  margin-bottom: 18px;
}
.login-field label {
  display: block;
  margin-bottom: 8px;
  font-size: 13px;
  color: var(--text-secondary);
}
.login-field input {
  width: 100%;
  height: 42px;
  box-sizing: border-box;
  padding: 0 12px;
  border-radius: 4px;
  border: 1px solid var(--border-color);
  background: rgba(4, 15, 30, 0.8);
  color: var(--text-primary);
  font-size: 14px;
  outline: none;
  transition: border-color 0.15s, box-shadow 0.15s;
}
.login-field input:focus {
  border-color: var(--accent-color);
  box-shadow: 0 0 0 2px rgba(35, 146, 255, 0.12);
}
.login-field input::placeholder {
  color: var(--text-muted);
}
.login-password {
  position: relative;
}
.login-password input {
  padding-right: 58px;
}
.eye-btn {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  background: transparent;
  border: none;
  color: var(--text-accent);
  font-size: 12px;
  cursor: pointer;
  padding: 4px 6px;
}
.login-options {
  display: flex;
  align-items: center;
  gap: 18px;
  margin: 2px 0 18px;
}
.login-check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: var(--text-secondary);
  cursor: pointer;
}
.login-check input {
  accent-color: var(--accent-color);
  cursor: pointer;
}
.login-error {
  margin-bottom: 14px;
  padding: 8px 10px;
  border-radius: 4px;
  background: rgba(255, 61, 79, 0.12);
  border: 1px solid rgba(255, 61, 79, 0.35);
  color: #ff8a95;
  font-size: 13px;
}
.login-btn {
  width: 100%;
  height: 42px;
  border: none;
  border-radius: 4px;
  background: linear-gradient(90deg, #1c7ed6, #35a2ff);
  color: #fff;
  font-size: 15px;
  letter-spacing: 2px;
  cursor: pointer;
  transition: filter 0.15s;
}
.login-btn:hover:not(:disabled) {
  filter: brightness(1.1);
}
.login-btn:disabled {
  opacity: 0.65;
  cursor: not-allowed;
}
.login-hint {
  margin: 16px 0 0;
  text-align: center;
  font-size: 12px;
  color: var(--text-muted);
  line-height: 1.5;
}
</style>
