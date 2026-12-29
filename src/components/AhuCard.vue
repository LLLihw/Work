<script setup>
import { computed, ref, onUnmounted } from 'vue'
import { fmtVal } from '../utils/format'
import StatusBadge from './StatusBadge.vue'
import { writePointValue } from '../api'
import { canOperate } from '../store/auth'

const props = defineProps({
  binding: { type: Object, required: true },
})
const emit = defineEmits(['refresh'])

const running = computed(() => Number(props.binding._value) > 0)
const alarm = computed(() => Number(props.binding._alarmValue) > 0)

const busy = ref(false)
const controlMsg = ref('')
const controlTone = ref('info')
let msgTimer = null
let alive = true

const switchXid = computed(() => String(props.binding.config?.switchXid || '').trim())
const switchBound = computed(() => !!switchXid.value)
const switchValue = computed(() => props.binding._switchValue)
const switchOn = computed(() => {
  const raw = switchValue.value
  if (raw === undefined || raw === null || raw === '') return running.value
  if (typeof raw === 'number') return raw > 0
  if (typeof raw === 'boolean') return raw
  const text = String(raw).trim().toLowerCase()
  if (['1', 'true', 'on', 'open', 'yes', '开启', '运行'].includes(text)) return true
  if (['0', 'false', 'off', 'close', 'no', '关闭', '停机'].includes(text)) return false
  const n = Number(text)
  return Number.isFinite(n) ? n > 0 : running.value
})
const controlAllowed = computed(() => switchBound.value && canOperate())
const controlTitle = computed(() => {
  if (!switchBound.value) return '请先在系统配置中绑定开关数据点 xid'
  if (!canOperate()) return '当前账号只读，无法操作开关'
  if (busy.value) return '指令下发中'
  return switchOn.value ? '点击关闭设备' : '点击开启设备'
})

function setControlMsg(tone, text, clearAfter = 4000) {
  controlTone.value = tone
  controlMsg.value = text
  if (msgTimer) {
    clearTimeout(msgTimer)
    msgTimer = null
  }
  if (clearAfter > 0) {
    msgTimer = setTimeout(() => {
      controlMsg.value = ''
      msgTimer = null
    }, clearAfter)
  }
}

onUnmounted(() => {
  alive = false
  if (msgTimer) clearTimeout(msgTimer)
})

async function onToggle() {
  if (busy.value) return
  if (!canOperate()) {
    setControlMsg('error', '当前账号无权操作开关')
    return
  }
  if (!switchBound.value) {
    setControlMsg('error', '未绑定开关数据点 xid')
    return
  }
  const target = switchOn.value ? 0 : 1
  busy.value = true
  try {
    const res = await writePointValue(switchXid.value, target)
    if (res && res.code != null && Number(res.code) !== 0) {
      throw new Error(res.msg || '数据点下发失败')
    }
    if (!alive) return
    setControlMsg('ok', target ? '开启指令已下发' : '关闭指令已下发', 3000)
    emit('refresh')
  } catch (e) {
    if (!alive) return
    setControlMsg('error', `下发失败：${e?.message || e}`, 6000)
  } finally {
    if (alive) busy.value = false
  }
}
</script>

<template>
  <div :class="['ahu-card', running ? 'is-on' : 'is-off', { 'has-alarm': alarm }]">
    <div class="dc-hd">
      <span class="dc-icon">暖</span>
      <span class="dc-name">{{ binding.label }}</span>
      <button
        type="button"
        class="ahu-switch"
        :class="{ on: switchOn, busy }"
        :disabled="!controlAllowed || busy"
        :title="controlTitle"
        role="switch"
        :aria-checked="switchOn"
        :aria-label="`${binding.label} 开关`"
        @click="onToggle"
      >
        <span class="ahu-switch-text">{{ busy ? '下发中' : (switchOn ? '开启' : '关闭') }}</span>
        <span class="ahu-switch-track"><span class="ahu-switch-knob"></span></span>
      </button>
      <span class="dc-tags">
        <StatusBadge :status="alarm ? 'alarm' : 'normal'" :text="alarm ? '告警' : '正常'" size="small" />
        <StatusBadge :status="running ? 'running' : 'offline'" :text="running ? '运行' : '停机'" size="small" />
      </span>
    </div>
    <div class="dc-grid">
      <div class="dc-item">
        <span class="dc-label">送风温度</span>
        <span class="dc-value">{{ fmtVal(binding._supplyTempValue, 1, '°C') }}</span>
      </div>
      <div class="dc-item">
        <span class="dc-label">回风温度</span>
        <span class="dc-value">{{ fmtVal(binding._returnTempValue, 1, '°C') }}</span>
      </div>
      <div class="dc-item">
        <span class="dc-label">风机频率</span>
        <span class="dc-value">{{ fmtVal(binding._fanFreqValue, 1, 'Hz') }}</span>
      </div>
      <div class="dc-item">
        <span class="dc-label">水阀开度</span>
        <span class="dc-value">{{ fmtVal(binding._valveValue, 0, '%') }}</span>
      </div>
    </div>
    <div class="dc-ft">
      <span class="dc-ft-label">滤网压差</span>
      <span class="dc-ft-right">
        <span v-if="controlMsg" :class="['dc-msg', controlTone]" :title="controlMsg">{{ controlMsg }}</span>
        <span class="dc-ft-value">{{ fmtVal(binding._filterValue, 0, 'Pa') }}</span>
      </span>
    </div>
  </div>
</template>

<style scoped>
.ahu-card {
  background: var(--bg-widget);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  min-width: 0;
  transition: all var(--transition-fast);
}
.ahu-card:hover {
  border-color: var(--border-glow);
  box-shadow: var(--shadow-glow);
}
.ahu-card > * + * { margin-top: 10px; }
.ahu-card.is-on { border-left: 3px solid var(--color-green); }
.ahu-card.is-off { border-left: 3px solid #666; opacity: 0.7; }
.ahu-card.has-alarm { border-color: rgba(255, 61, 79, 0.5); }
.dc-hd {
  display: flex;
  align-items: center;
  min-width: 0;
}
.dc-hd > * + * { margin-left: 8px; }
.dc-icon {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--text-accent);
  background: rgba(0, 212, 255, 0.12);
}
.dc-name {
  flex: 1;
  min-width: 0;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 1px;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dc-tags { display: flex; flex-shrink: 0; }
.dc-tags > * + * { margin-left: 6px; }
.ahu-switch {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  gap: 6px;
  padding: 3px 8px;
  border: 1px solid rgba(0, 212, 255, 0.25);
  border-radius: 999px;
  background: rgba(0, 212, 255, 0.06);
  color: var(--text-muted);
  font-size: 11px;
  font-weight: 600;
  line-height: 1;
  cursor: pointer;
  transition: all var(--transition-fast);
}
.ahu-switch:hover:not(:disabled) {
  border-color: var(--color-cyan);
  color: var(--text-accent);
}
.ahu-switch:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}
.ahu-switch.on {
  color: var(--color-green);
  border-color: rgba(0, 230, 118, 0.45);
}
.ahu-switch.busy { cursor: wait; }
.ahu-switch-text {
  min-width: 2.2em;
  text-align: center;
}
.ahu-switch-track {
  position: relative;
  width: 28px;
  height: 16px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.35);
  transition: background var(--transition-fast);
}
.ahu-switch.on .ahu-switch-track { background: var(--color-green); }
.ahu-switch-knob {
  position: absolute;
  top: 2px;
  left: 2px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: #fff;
  transition: transform var(--transition-fast);
}
.ahu-switch.on .ahu-switch-knob { transform: translateX(12px); }
.dc-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}
.dc-item {
  display: flex;
  flex-direction: column;
  padding: 6px 8px;
  background: rgba(255, 255, 255, 0.02);
  border-radius: var(--radius-sm);
}
.dc-label {
  font-size: 12px;
  color: var(--text-muted);
}
.dc-value {
  margin-top: 2px;
  font-family: var(--font-digital);
  font-size: 17px;
  font-weight: 600;
  color: var(--text-accent);
}
.dc-ft {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-top: 6px;
  border-top: 1px solid rgba(0, 150, 255, 0.1);
  font-size: 13px;
  color: var(--text-muted);
}
.dc-ft-value {
  font-family: var(--font-digital);
  font-size: 15px;
  font-weight: 600;
  color: var(--text-secondary);
}
.dc-ft-right {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 8px;
}
.dc-msg {
  max-width: 160px;
  font-size: 12px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dc-msg.ok { color: var(--color-green); }
.dc-msg.error { color: var(--color-red); }
.dc-msg.info { color: var(--text-muted); }
</style>
