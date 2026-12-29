<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { getSubsystemByCode } from '../config/registry.js'
import DashboardPage from './DashboardPage.vue'

const route = useRoute()

const subsystem = computed(() => getSubsystemByCode(route.params.code))
const pageCode = computed(() => subsystem.value?.pages?.[0]?.code || '')
</script>

<template>
  <DashboardPage v-if="pageCode" :page-code="pageCode" />
  <div v-else class="page-container not-found">
    <div class="nf-title">子系统未接入</div>
    <div class="nf-msg">未找到子系统「{{ route.params.code }}」，该子系统可能还在规划中。</div>
  </div>
</template>

<style scoped>
.not-found {
  align-items: center;
  justify-content: center;
}
.nf-title {
  font-size: 22px;
  color: var(--text-primary);
  letter-spacing: 4px;
}
.nf-msg {
  margin-top: 10px;
  font-size: 14px;
  color: var(--text-muted);
}
</style>
