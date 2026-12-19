<script setup lang="ts">
import { rarityBoost } from '~/utils/dexFactory'

/**
 * Jauge de rareté de 1 à 100, qui sert aussi de réglage : la partie pleine est
 * la rareté actuelle, la partie rayée est le gain visé, et on fait glisser la
 * poignée pour choisir la rareté d'arrivée. La poignée ne descend jamais sous
 * la rareté actuelle. Les repères 50, 75 et 90 sont les paliers de couleur de
 * la pastille de rareté.
 */
const props = defineProps<{
  /** Rareté actuelle du Shlagémon. */
  current: number
  /** Rareté visée (au moins `current + 1` tant que ce n'est pas le maximum). */
  target: number
  disabled?: boolean
}>()

const emit = defineEmits<{ (e: 'update:target', value: number): void }>()
const { t, n } = useI18n()
const MAX_RARITY = computed(() => useAnomalyStore().maxRarity)

/** Largeur de la poignée en px : sert à aligner les remplissages sur son centre. */
const THUMB = 24

function pos(rarity: number): string {
  const p = (Math.min(MAX_RARITY.value, Math.max(1, rarity)) - 1) / (MAX_RARITY.value - 1)
  return `calc(${p * 100}% + ${(0.5 - p) * THUMB}px)`
}

const TICKS = computed(() => MAX_RARITY.value > 100
  ? [1, 50, 100, 150, 200]
  : [1, 50, 75, 90, 100])

const gain = computed(() => Math.max(0, props.target - props.current))

function onInput(e: Event) {
  const el = e.target as HTMLInputElement
  const floor = Math.min(MAX_RARITY.value, props.current + 1)
  const next = Math.min(MAX_RARITY.value, Math.max(floor, Number(el.value)))
  el.value = String(next)
  emit('update:target', next)
}

function boost(rarity: number): string {
  return n(rarityBoost(rarity), { maximumFractionDigits: 2 })
}
</script>

<template>
  <div class="flex flex-col gap-1">
    <div class="flex items-baseline justify-between gap-2 text-xs text-gray-600 dark:text-gray-300">
      <span>{{ t('components.dojo.RarityGauge.current', { n: current }) }}</span>
      <span v-if="gain > 0" class="text-sm text-gray-900 font-bold dark:text-gray-100">{{ t('components.dojo.RarityGauge.after', { n: target }) }}</span>
    </div>
    <div class="relative h-5" aria-hidden="true">
      <span
        v-if="gain > 0"
        class="absolute top-0 rounded-full bg-brand-600 px-1.5 text-xs text-brand-on font-bold tabular-nums -translate-x-1/2"
        :style="{ left: pos(target) }"
      >
        +<UiNum :value="gain" />
      </span>
    </div>

    <div class="relative h-3 rounded-full bg-gray-200 dark:bg-gray-700">
      <div class="absolute inset-y-0 left-0 rounded-full bg-gray-500 dark:bg-gray-400" :style="{ width: pos(current) }" />
      <div
        v-if="gain > 0"
        class="gauge-gain absolute inset-y-0 rounded-r-full"
        :style="{ left: pos(current), width: `calc(${pos(target)} - ${pos(current)})` }"
      />
      <span
        v-for="tick in TICKS"
        :key="tick"
        class="absolute top-full mt-0.5 h-1.5 w-px bg-gray-400 dark:bg-gray-500"
        :style="{ left: pos(tick) }"
        aria-hidden="true"
      />
      <input
        type="range"
        class="gauge-range absolute left-0 w-full -top-2"
        :min="1"
        :max="MAX_RARITY"
        step="1"
        :value="target"
        :disabled="disabled"
        :aria-label="t('components.dojo.RarityGauge.label')"
        :aria-valuetext="t('components.dojo.RarityGauge.valueText', { from: current, to: target })"
        @input="onInput"
      >
    </div>

    <div class="relative mt-2 h-4 text-[0.6875rem] text-gray-500 tabular-nums dark:text-gray-400" aria-hidden="true">
      <span
        v-for="tick in TICKS"
        :key="tick"
        class="absolute -translate-x-1/2"
        :style="{ left: pos(tick) }"
      >
        {{ tick }}
      </span>
    </div>

    <p class="text-xs text-gray-600 dark:text-gray-300">
      {{ t('components.dojo.RarityGauge.boost', { from: boost(current), to: boost(Math.max(current, target)) }) }}
    </p>
  </div>
</template>

<style scoped>
.gauge-gain {
  background-color: rgb(var(--brand-300, 196 181 253));
  background-image: repeating-linear-gradient(
    135deg,
    rgb(var(--brand-600, 124 58 237) / 0.55) 0 4px,
    transparent 4px 8px
  );
}
.gauge-range {
  height: 1.75rem;
  margin: 0;
  background: transparent;
  appearance: none;
  -webkit-appearance: none;
  cursor: pointer;
  touch-action: pan-y;
}
.gauge-range::-webkit-slider-runnable-track {
  height: 1.75rem;
  background: transparent;
}
.gauge-range::-moz-range-track {
  height: 1.75rem;
  background: transparent;
}
.gauge-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 24px;
  height: 24px;
  margin-top: 2px;
  border-radius: 9999px;
  background: #fff;
  border: 3px solid rgb(var(--brand-600, 124 58 237));
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.3);
}
.gauge-range::-moz-range-thumb {
  width: 18px;
  height: 18px;
  border-radius: 9999px;
  background: #fff;
  border: 3px solid rgb(var(--brand-600, 124 58 237));
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.3);
}
.gauge-range:focus-visible {
  outline: 2px solid rgb(var(--brand-600, 124 58 237));
  outline-offset: 2px;
  border-radius: 9999px;
}
.gauge-range:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}
</style>
