/**
 * 登录 / 用户 / 权限
 *
 * 登录走后端 token 鉴权：POST /api/login 校验 config.users 并签发带过期时间的签名 token。
 * token + 用户信息存于 localStorage（dcim_session）；敏感操作（保存配置/改密码）
 * 由后端强制校验 token（保存配置要求 sysadmin 超级管理员）。
 */
import { ref } from 'vue'
import { loginApi, logoutApi, changePasswordApi, verifyApi } from '../api'
import {
  clearSession as clearSessionStorage,
  readSession,
  writeSession,
  getToken,
  isSessionExpired,
} from '../utils/session'

const REMEMBER_KEY = 'dcim_remembered'
const AUTOLOGIN_KEY = 'dcim_autologin'

const currentUser = ref(null)

function clearSession() {
  clearSessionStorage()
  currentUser.value = null
}

function loadSession() {
  const s = readSession()
  if (s && s.user && !isSessionExpired(s)) {
    currentUser.value = s.user
  } else {
    clearSession()
  }
}
loadSession()

export function getCurrentUser() {
  return currentUser.value
}

export function isLoggedIn() {
  if (!currentUser.value) return false
  if (isSessionExpired(readSession())) {
    clearSession()
    return false
  }
  return true
}

export function isAdmin() {
  return currentUser.value?.role === 'admin'
}

export function isSysAdmin() {
  return currentUser.value?.role === 'sysadmin'
}

/** 可操作设备控制点（开关等）：超级管理员或管理员；访客只读 */
export function canOperate() {
  return currentUser.value?.role === 'sysadmin' || currentUser.value?.role === 'admin'
}

export function getRemembered() {
  try {
    return JSON.parse(localStorage.getItem(REMEMBER_KEY) || 'null')
  } catch (e) {
    return null
  }
}

export function getAutoLogin() {
  try {
    return localStorage.getItem(AUTOLOGIN_KEY) === '1'
  } catch (e) {
    return false
  }
}

/**
 * 登录校验（走 /api/login）
 * @returns {Promise<{ok:boolean, msg?:string}>}
 */
export async function login(username, password, remember, auto) {
  const r = await loginApi(username, password)
  if (!r || r.code !== 0 || !r.token) {
    return { ok: false, msg: (r && r.msg) || '用户名或密码错误' }
  }
  currentUser.value = r.user
  const expiresAt = (typeof r.expiresAt === 'number' && r.expiresAt > 0)
    ? r.expiresAt
    : Date.now() + 120 * 60 * 1000
  writeSession({ token: r.token, user: r.user, expiresAt })

  try {
    if (remember) localStorage.setItem(REMEMBER_KEY, JSON.stringify({ username, password }))
    else localStorage.removeItem(REMEMBER_KEY)
    localStorage.setItem(AUTOLOGIN_KEY, (remember && auto) ? '1' : '0')
  } catch (e) {}
  return { ok: true }
}

/** 退出登录（保留记住密码/自动登录标记，便于下次自动登录） */
export function logout() {
  logoutApi(getToken())
  clearSession()
}

/** 校验会话；网络异常(status=0)不判失效，避免误登出 */
export async function verifySession() {
  const token = getToken()
  if (!token) return { ok: false, code: 401 }
  const { status, data } = await verifyApi(token)
  if (status === 200) {
    const prev = readSession()
    const user = data?.user || currentUser.value || prev?.user
    if (user) currentUser.value = user
    const newToken = (typeof data?.token === 'string' && data.token) ? data.token : token
    const expiresAt = (typeof data?.expiresAt === 'number' && data.expiresAt > 0)
      ? data.expiresAt
      : (prev && prev.expiresAt)
    writeSession({ token: newToken, user, expiresAt })
    return { ok: true, code: 0, role: user?.role }
  }
  if (status === 401) {
    clearSession()
    return { ok: false, code: 401 }
  }
  return { ok: true, code: status }
}

/** 心跳续签：周期向后端 verify，滑动续签 + 失效自动跳登录 */
const HEARTBEAT_MS = 60 * 1000
let heartbeatTimer = null

function redirectToLogin() {
  if (!window.location.hash.includes('/login')) {
    window.location.hash = '#/login'
  }
}

export function startSessionHeartbeat() {
  stopSessionHeartbeat()
  heartbeatTimer = setInterval(async () => {
    if (!currentUser.value) return
    if (isSessionExpired(readSession())) {
      clearSession()
      redirectToLogin()
      return
    }
    const r = await verifySession()
    if (!r.ok && r.code === 401) redirectToLogin()
  }, HEARTBEAT_MS)
}

export function stopSessionHeartbeat() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer)
    heartbeatTimer = null
  }
}

/** 修改密码：/api/password（校验 token + 旧密码，写回 config.users） */
export async function changePassword(username, oldPwd, newPwd) {
  const r = await changePasswordApi(getToken(), username, oldPwd, newPwd)
  if (!r || r.code !== 0) {
    return { ok: false, msg: (r && r.msg) || '修改失败' }
  }
  const rem = getRemembered()
  if (rem && rem.username === username) {
    rem.password = newPwd
    try { localStorage.setItem(REMEMBER_KEY, JSON.stringify(rem)) } catch (e) {}
  }
  return { ok: true }
}

export { clearSession, getToken }
export { SESSION_KEY } from '../utils/session'
