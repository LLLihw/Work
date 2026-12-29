/**
 * 会话本地缓存工具（与 api 层解耦，避免循环依赖）
 * 结构：{ token, user, expiresAt }
 */
export const SESSION_KEY = 'dcim_session'

export function readSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null')
  } catch (e) {
    return null
  }
}

export function writeSession(s) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(s))
  } catch (e) {}
}

export function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch (e) {}
}

export function getToken() {
  const s = readSession()
  return (s && s.token) || ''
}

export function isSessionExpired(s) {
  if (!s) return true
  const e = s.expiresAt
  if (typeof e !== 'number' || !isFinite(e)) return true
  return e <= Date.now()
}
