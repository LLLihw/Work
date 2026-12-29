<script setup>
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import TopHeader from './components/TopHeader.vue'
import { startSessionHeartbeat, stopSessionHeartbeat, isLoggedIn } from './store/auth'

const route = useRoute()
const isPublicPage = computed(() => !!route.meta.public)

watch(
  () => [isPublicPage.value, isLoggedIn()],
  () => {
    if (!isPublicPage.value && isLoggedIn()) startSessionHeartbeat()
    else stopSessionHeartbeat()
  },
  { immediate: true }
)
</script>

<template>
  <div class="app-wrapper">
    <TopHeader v-if="!isPublicPage" />
    <main :class="['app-main', { 'app-main-public': isPublicPage }]">
      <router-view />
    </main>
  </div>
</template>

<style scoped>
.app-wrapper {
  width: 100vw;
  height: 100vh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background:
    radial-gradient(ellipse at 20% 20%, rgba(0, 80, 160, 0.12) 0%, transparent 50%),
    radial-gradient(ellipse at 80% 80%, rgba(0, 120, 200, 0.08) 0%, transparent 50%),
    var(--bg-primary);
}
.app-main {
  flex: 1;
  overflow: hidden;
  position: relative;
  z-index: 1;
}
.app-main-public {
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: auto;
}
</style>
