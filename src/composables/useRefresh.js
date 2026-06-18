import { ref } from 'vue'

const interval = ref(10000)

export const REFRESH_OPTIONS = [
  { label: '5s', value: 5000 },
  { label: '10s', value: 10000 },
  { label: '15s', value: 15000 },
  { label: '30s', value: 30000 },
  { label: '1min', value: 60000 }
]

/** 供 config.json 加载时调用 */
export function setRefreshInterval(ms) {
  interval.value = ms
}

export function useRefreshInterval() {
  function getInterval() {
    return interval.value
  }

  function setIntervalVal(ms) {
    interval.value = ms
  }

  return { interval, getInterval, setIntervalVal, options: REFRESH_OPTIONS }
}
