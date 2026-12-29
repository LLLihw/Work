<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { getCurrentUser, isSysAdmin, logout, changePassword } from '../store/auth'

const router = useRouter()
const route = useRoute()

const open = ref(false)
const wrap = ref(null)

const user = computed(() => getCurrentUser())
const roleLabel = computed(() => ({
  sysadmin: '超级管理员',
  admin: '管理员',
  guest: '访客',
}[user.value?.role] || '用户'))
const initial = computed(() => {
  const n = user.value?.username || '?'
  return n.slice(0, 1).toUpperCase()
})

function toggle() {
  open.value = !open.value
}

function goConfig() {
  open.value = false
  router.push('/config')
}

function doLogout() {
  open.value = false
  logout()
  router.replace('/login')
}

// ---- 修改密码 ----
const showPwd = ref(false)
const oldPwd = ref('')
const newPwd = ref('')
const confirmPwd = ref('')
const pwdErr = ref('')
const pwdOk = ref('')
const saving = ref(false)

function openPwd() {
  open.value = false
  oldPwd.value = ''
  newPwd.value = ''
  confirmPwd.value = ''
  pwdErr.value = ''
  pwdOk.value = ''
  showPwd.value = true
}

function closePwd() {
  if (saving.value) return
  showPwd.value = false
}

async function submitPwd() {
  pwdErr.value = ''
  pwdOk.value = ''
  if (!oldPwd.value) {
    pwdErr.value = '请输入原密码'
    return
  }
  if (!newPwd.value || newPwd.value.length < 6) {
    pwdErr.value = '新密码长度不能少于 6 位'
    return
  }
  if (newPwd.value !== confirmPwd.value) {
    pwdErr.value = '两次输入的新密码不一致'
    return
  }
  saving.value = true
  try {
    const r = await changePassword(user.value?.username, oldPwd.value, newPwd.value)
    if (!r.ok) {
      pwdErr.value = r.msg || '修改失败'
      return
    }
    pwdOk.value = '密码修改成功'
    oldPwd.value = ''
    newPwd.value = ''
    confirmPwd.value = ''
  } catch (e) {
    pwdErr.value = e.message || '修改失败'
  } finally {
    saving.value = false
  }
}

function onDocClick(e) {
  if (!open.value) return
  if (wrap.value && !wrap.value.contains(e.target)) open.value = false
}

function onKeydown(e) {
  if (e.key === 'Escape') {
    open.value = false
    closePwd()
  }
}

watch(() => route.path, () => { open.value = false })

onMounted(() => {
  document.addEventListener('click', onDocClick)
  document.addEventListener('keydown', onKeydown)
})
onUnmounted(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div ref="wrap" class="user-wrap">
    <button class="user-btn" type="button" @click.stop="toggle" title="用户菜单">
      <span class="user-avatar">{{ initial }}</span>
      <span class="user-meta">
        <span class="user-name">{{ user?.username || '未登录' }}</span>
        <span class="user-role">{{ roleLabel }}</span>
      </span>
      <span class="user-caret">▾</span>
    </button>

    <div v-if="open" class="user-menu">
      <button v-if="isSysAdmin()" class="um-item" type="button" @click.stop="goConfig">
        <span class="um-ico">⚙</span>
        <span>系统配置</span>
      </button>
      <button class="um-item" type="button" @click.stop="openPwd">
        <span class="um-ico">🔑</span>
        <span>修改密码</span>
      </button>
      <button class="um-item danger" type="button" @click.stop="doLogout">
        <span class="um-ico">⏻</span>
        <span>退出登录</span>
      </button>
    </div>

    <Teleport to="body">
      <div v-if="showPwd" class="pwd-mask" @mousedown.self="closePwd">
        <div class="pwd-dialog" role="dialog" aria-modal="true" aria-label="修改密码">
          <div class="pwd-head">
            <span>修改密码</span>
            <button type="button" class="pwd-close" @click="closePwd" title="关闭">×</button>
          </div>
          <form class="pwd-body" @submit.prevent="submitPwd">
            <label class="pwd-field">
              <span>原密码</span>
              <input v-model="oldPwd" type="password" autocomplete="current-password" :disabled="saving" />
            </label>
            <label class="pwd-field">
              <span>新密码</span>
              <input v-model="newPwd" type="password" autocomplete="new-password" :disabled="saving" />
            </label>
            <label class="pwd-field">
              <span>确认新密码</span>
              <input v-model="confirmPwd" type="password" autocomplete="new-password" :disabled="saving" />
            </label>
            <div v-if="pwdErr" class="pwd-msg err">{{ pwdErr }}</div>
            <div v-if="pwdOk" class="pwd-msg ok">{{ pwdOk }}</div>
            <div class="pwd-actions">
              <button type="button" class="pwd-btn ghost" :disabled="saving" @click="closePwd">取消</button>
              <button type="submit" class="pwd-btn primary" :disabled="saving">
                {{ saving ? '提交中...' : '确认修改' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.user-wrap { position: relative; flex-shrink: 0; }
.user-btn {
  display: flex;
  align-items: center;
  background: transparent;
  border: 1px solid rgba(0, 180, 255, 0.25);
  color: var(--text-secondary);
  padding: 4px 8px 4px 5px;
  border-radius: var(--radius-sm);
  cursor: pointer;
  font-family: var(--font-body);
  transition: all var(--transition-fast);
}
.user-btn:hover {
  border-color: var(--border-glow);
  background: rgba(0, 150, 255, 0.1);
}
.user-avatar {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  color: #fff;
  background: linear-gradient(135deg, #1c7ed6, #35a2ff);
  margin-right: 7px;
  flex-shrink: 0;
}
.user-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  line-height: 1.2;
}
.user-name { font-size: 13px; color: var(--text-primary); }
.user-role { font-size: 10px; color: var(--text-muted); margin-top: 2px; }
.user-caret { font-size: 10px; color: var(--text-muted); margin-left: 5px; }
.user-menu {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  min-width: 168px;
  padding: 6px;
  background: rgba(8, 28, 55, 0.98);
  border: 1px solid var(--border-glow);
  border-radius: var(--radius-md);
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5), 0 0 20px rgba(0, 150, 255, 0.15);
  z-index: 40;
}
.um-item {
  display: flex;
  align-items: center;
  width: 100%;
  padding: 8px 10px;
  background: transparent;
  border: none;
  border-radius: var(--radius-sm);
  color: var(--text-secondary);
  font-size: 13px;
  font-family: var(--font-body);
  text-align: left;
  cursor: pointer;
  transition: all var(--transition-fast);
}
.um-item:hover { background: rgba(0, 150, 255, 0.12); color: var(--text-primary); }
.um-item.danger:hover { background: rgba(255, 61, 79, 0.12); color: #ff8a95; }
.um-ico { width: 18px; margin-right: 8px; text-align: center; }

/* ---- 修改密码弹窗 ---- */
.pwd-mask {
  position: fixed;
  inset: 0;
  z-index: 1000;
  background: rgba(0, 0, 0, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  backdrop-filter: blur(3px);
}
.pwd-dialog {
  width: 380px;
  max-width: calc(100vw - 32px);
  background: linear-gradient(180deg, rgba(10, 29, 52, 0.99), rgba(6, 19, 36, 1));
  border: 1px solid var(--border-glow);
  border-radius: var(--radius-md);
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.6);
  color: var(--text-primary);
}
.pwd-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 18px;
  border-bottom: 1px solid rgba(0, 180, 255, 0.15);
  font-size: 15px;
  font-weight: 600;
  color: var(--text-accent);
  letter-spacing: 1px;
}
.pwd-close {
  background: transparent;
  border: none;
  color: var(--text-muted);
  font-size: 22px;
  line-height: 1;
  cursor: pointer;
  padding: 0 2px;
}
.pwd-close:hover { color: var(--text-primary); }
.pwd-body { padding: 16px 18px 18px; }
.pwd-field { display: block; margin-bottom: 14px; }
.pwd-field > span {
  display: block;
  margin-bottom: 6px;
  font-size: 13px;
  color: var(--text-secondary);
}
.pwd-field input {
  width: 100%;
  height: 38px;
  box-sizing: border-box;
  padding: 0 10px;
  border-radius: 4px;
  border: 1px solid var(--border-color);
  background: rgba(4, 15, 30, 0.8);
  color: var(--text-primary);
  font-size: 14px;
  outline: none;
}
.pwd-field input:focus { border-color: var(--accent-color); }
.pwd-msg {
  margin-bottom: 12px;
  padding: 7px 10px;
  border-radius: 4px;
  font-size: 12px;
}
.pwd-msg.err { background: rgba(255, 61, 79, 0.12); border: 1px solid rgba(255, 61, 79, 0.35); color: #ff8a95; }
.pwd-msg.ok { background: rgba(0, 214, 143, 0.12); border: 1px solid rgba(0, 214, 143, 0.35); color: #6ff0bd; }
.pwd-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 6px;
}
.pwd-btn {
  height: 34px;
  padding: 0 16px;
  border-radius: 4px;
  font-size: 13px;
  font-family: var(--font-body);
  cursor: pointer;
}
.pwd-btn.ghost {
  background: transparent;
  border: 1px solid var(--border-color);
  color: var(--text-secondary);
}
.pwd-btn.ghost:hover { border-color: var(--border-glow); color: var(--text-primary); }
.pwd-btn.primary {
  background: linear-gradient(90deg, #1c7ed6, #35a2ff);
  border: none;
  color: #fff;
}
.pwd-btn:disabled { opacity: 0.6; cursor: not-allowed; }
</style>
