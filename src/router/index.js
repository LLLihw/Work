import { createRouter, createWebHashHistory } from 'vue-router'
import Overview from '../views/Overview.vue'
import ColdAisle from '../views/ColdAisle.vue'
import PowerRoom from '../views/PowerRoom.vue'

const routes = [
  {
    path: '/',
    name: 'Overview',
    component: Overview,
    meta: { title: '动环总览', pageCode: 'overview' }
  },
  {
    path: '/cold-aisle/:id',
    name: 'ColdAisle',
    component: ColdAisle,
    meta: { title: '冷通道', pageCode: 'cold-aisle' },
    props: route => ({ aisleId: Number(route.params.id) })
  },
  {
    path: '/power-room',
    name: 'PowerRoom',
    component: PowerRoom,
    meta: { title: '配电室', pageCode: 'power-room' }
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

export default router
