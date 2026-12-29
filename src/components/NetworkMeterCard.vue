<script setup>
import { computed } from 'vue'
import { fmtVal } from '../utils/format'

const props = defineProps({
  binding: { type: Object, required: true },
})

const b = computed(() => props.binding)
const online = computed(() => {
  const v = b.value._value
  if (v == null || v === '') return false
  return Number(v) > 0
})
const commText = computed(() => (online.value ? '通讯正常' : '通讯告警'))

const phases = computed(() => [
  {
    key: 'A',
    label: 'A 相',
    voltage: b.value._phaseAVoltageValue,
    current: b.value._currentAValue,
    active: b.value._activeAValue,
    reactive: b.value._reactiveAValue,
    pf: b.value._pfAValue,
    apparent: b.value._apparentAValue,
  },
  {
    key: 'B',
    label: 'B 相',
    voltage: b.value._phaseBVoltageValue,
    current: b.value._currentBValue,
    active: b.value._activeBValue,
    reactive: b.value._reactiveBValue,
    pf: b.value._pfBValue,
    apparent: b.value._apparentBValue,
  },
  {
    key: 'C',
    label: 'C 相',
    voltage: b.value._phaseCVoltageValue,
    current: b.value._currentCValue,
    active: b.value._activeCValue,
    reactive: b.value._reactiveCValue,
    pf: b.value._pfCValue,
    apparent: b.value._apparentCValue,
  },
])

const totals = computed(() => [
  { label: '总有功功率', value: b.value._totalActiveValue, decimals: 2, unit: 'kW' },
  { label: '总无功功率', value: b.value._totalReactiveValue, decimals: 2, unit: 'kvar' },
  { label: '总视在功率', value: b.value._totalApparentValue, decimals: 2, unit: 'kVA' },
  { label: '频率', value: b.value._freqValue, decimals: 2, unit: 'Hz' },
])

const energies = computed(() => [
  { label: '正向有功电能', value: b.value._activeEnergyInValue, unit: 'kWh' },
  { label: '反向有功电能', value: b.value._activeEnergyOutValue, unit: 'kWh' },
  { label: '正向无功电能', value: b.value._reactiveEnergyInValue, unit: 'kvarh' },
  { label: '反向无功电能', value: b.value._reactiveEnergyOutValue, unit: 'kvarh' },
])
</script>

<template>
  <div :class="['meter-card', { offline: !online }]">
    <div class="meter-head">
      <span class="meter-icon">表</span>
      <span class="meter-name">{{ binding.label }}</span>
      <span :class="['meter-comm', online ? 'normal' : 'alarm']">{{ commText }}</span>
    </div>

    <div class="meter-totals">
      <div v-for="item in totals" :key="item.label" class="meter-total">
        <span class="meter-label">{{ item.label }}</span>
        <span class="meter-total-value">{{ fmtVal(item.value, item.decimals, item.unit) }}</span>
      </div>
    </div>

    <div class="meter-phase-head">
      <span class="meter-phase-title">三相电参</span>
      <span class="meter-line-voltage">
        <span>线电压</span>
        <span>AB {{ fmtVal(b._lineAbVoltageValue, 1, 'V') }}</span>
        <span>BC {{ fmtVal(b._lineBcVoltageValue, 1, 'V') }}</span>
        <span>CA {{ fmtVal(b._lineCaVoltageValue, 1, 'V') }}</span>
      </span>
    </div>

    <div class="meter-phases">
      <div v-for="p in phases" :key="p.key" class="meter-phase">
        <div class="meter-phase-name">{{ p.label }}</div>
        <div class="meter-row">
          <span>相电压</span>
          <span class="meter-val">{{ fmtVal(p.voltage, 1, 'V') }}</span>
        </div>
        <div class="meter-row">
          <span>电流</span>
          <span class="meter-val">{{ fmtVal(p.current, 2, 'A') }}</span>
        </div>
        <div class="meter-row">
          <span>有功</span>
          <span class="meter-val">{{ fmtVal(p.active, 2, 'kW') }}</span>
        </div>
        <div class="meter-row">
          <span>无功</span>
          <span class="meter-val">{{ fmtVal(p.reactive, 2, 'kvar') }}</span>
        </div>
        <div class="meter-row">
          <span>功率因数</span>
          <span class="meter-val">{{ fmtVal(p.pf, 2) }}</span>
        </div>
        <div class="meter-row">
          <span>视在功率</span>
          <span class="meter-val">{{ fmtVal(p.apparent, 2, 'kVA') }}</span>
        </div>
      </div>
    </div>

    <div class="meter-energies">
      <div v-for="item in energies" :key="item.label" class="meter-energy">
        <span class="meter-label">{{ item.label }}</span>
        <span class="meter-energy-value">{{ fmtVal(item.value, 2, item.unit) }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.meter-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: var(--bg-widget);
  min-width: 0;
}
.meter-card.offline { opacity: 0.72; }
.meter-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.meter-icon {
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
.meter-name {
  flex: 1;
  min-width: 0;
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 1px;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.meter-comm {
  flex-shrink: 0;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
}
.meter-comm.normal { color: var(--color-green); background: rgba(0, 230, 118, 0.12); }
.meter-comm.alarm { color: var(--color-red); background: rgba(255, 61, 79, 0.16); }
.meter-totals {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  padding: 6px 0;
  border-top: 1px solid rgba(0, 150, 255, 0.1);
  border-bottom: 1px solid rgba(0, 150, 255, 0.1);
}
.meter-total {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 4px 7px;
  border-radius: var(--radius-sm);
  background: rgba(255, 255, 255, 0.025);
  min-width: 0;
}
.meter-label {
  font-size: 12px;
  color: var(--text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.meter-total-value {
  font-family: var(--font-digital);
  font-size: 15px;
  font-weight: 600;
  color: var(--text-accent);
  white-space: nowrap;
}
.meter-phase-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.meter-phase-title { font-size: 13px; font-weight: 600; color: var(--text-secondary); }
.meter-line-voltage {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  color: var(--text-muted);
  white-space: nowrap;
}
.meter-line-voltage .meter-val { color: var(--text-accent); }
.meter-phases {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.meter-phase {
  padding: 6px 9px;
  border-radius: var(--radius-sm);
  background: rgba(0, 212, 255, 0.04);
  border: 1px solid rgba(0, 150, 255, 0.1);
  min-width: 0;
}
.meter-phase-name {
  margin-bottom: 4px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-accent);
}
.meter-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
  padding: 1px 0;
  font-size: 11px;
  color: var(--text-muted);
}
.meter-row > span:first-child { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.meter-val {
  flex-shrink: 0;
  font-family: var(--font-digital);
  font-size: 12px;
  font-weight: 600;
  color: var(--text-accent);
  white-space: nowrap;
}
.meter-energies {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  padding-top: 6px;
  border-top: 1px solid rgba(0, 150, 255, 0.1);
}
.meter-energy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.meter-energy-value {
  font-family: var(--font-digital);
  font-size: 13px;
  font-weight: 600;
  color: var(--text-accent);
  white-space: nowrap;
}
</style>
