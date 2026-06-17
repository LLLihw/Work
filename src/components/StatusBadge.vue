<script setup>
defineProps({
  status: {
    type: String,
    default: 'normal' // normal | warning | alarm | offline | running | online
  },
  text: {
    type: String,
    default: ''
  },
  showText: {
    type: Boolean,
    default: true
  },
  size: {
    type: String,
    default: 'default' // small | default | large
  }
})

const STATUS_MAP = {
  normal: { color: '#00e676', label: '正常', class: 'status-normal' },
  warning: { color: '#ffc107', label: '告警', class: 'status-warning' },
  alarm: { color: '#ff3d4f', label: '故障', class: 'status-alarm' },
  critical: { color: '#ff3d4f', label: '严重', class: 'status-alarm' },
  major: { color: '#ff9800', label: '重要', class: 'status-warning' },
  minor: { color: '#ffc107', label: '次要', class: 'status-warning' },
  offline: { color: '#666', label: '离线', class: 'status-offline' },
  running: { color: '#00e676', label: '运行中', class: 'status-normal' },
  online: { color: '#00e676', label: '在线', class: 'status-normal' },
  battery: { color: '#ffc107', label: '电池', class: 'status-warning' },
  bypass: { color: '#ff9800', label: '旁路', class: 'status-warning' },
  fault: { color: '#ff3d4f', label: '故障', class: 'status-alarm' }
}
</script>

<template>
  <span :class="['status-badge', `size-${size}`, STATUS_MAP[status]?.class || 'status-offline']">
    <span class="status-dot" :style="{ background: STATUS_MAP[status]?.color || '#666' }"></span>
    <span v-if="showText" class="status-label">{{ text || STATUS_MAP[status]?.label || status }}</span>
  </span>
</template>

<style scoped>
.status-badge {
  display: inline-flex;
  align-items: center;
  font-size: 15px;
}
.status-badge > * + * { margin-left: 6px; }
.size-small { font-size: 13px; }
.size-small > * + * { margin-left: 4px; }
.size-small .status-dot { width: 6px; height: 6px; }
.size-large { font-size: 17px; }
.size-large > * + * { margin-left: 8px; }
.size-large .status-dot { width: 12px; height: 12px; }
.status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  box-shadow: 0 0 8px currentColor;
  flex-shrink: 0;
}
.status-label {
  white-space: nowrap;
}
</style>
