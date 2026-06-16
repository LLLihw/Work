<script setup>
import TopHeader from './components/TopHeader.vue'
</script>

<template>
  <div class="app-wrapper">
    <TopHeader />
    <main class="app-main">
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
</style>
