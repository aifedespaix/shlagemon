<script setup lang="ts">
import { ETRON_HOURS, ETRON_TRIGGERS, sleepLeft } from '~/utils/etronTriggers'

/**
 * The catalogue of what moves the market: the hours on the dot and the
 * player's own actions, each with its direction, strength and what it takes.
 * Triggers that sleep after firing show how long is left.
 */
const props = defineProps<{ now: number }>()

const { t } = useI18n()
const market = useEtronStore()

function arrows(sign: 1 | -1, tier: number) {
  return (sign > 0
    ? '▲'
    : '▼').repeat(tier)
}
function tone(sign: 1 | -1) {
  return sign > 0
    ? 'text-emerald-600 dark:text-emerald-400'
    : 'text-rose-600 dark:text-rose-400'
}

const hours = computed(() => ETRON_HOURS.map(([hour, id, sign, tier]) => ({
  id,
  hour,
  sign,
  tier,
  next: new Date(props.now).getHours() === hour,
})))
const actions = computed(() => ETRON_TRIGGERS.map((def) => {
  const left = sleepLeft(market.activity, def.id, props.now)
  return {
    def,
    minutes: Math.round(def.window / 60_000),
    left: left > 0
      ? Math.ceil(left / 60_000)
      : 0,
  }
}))
</script>

<template>
  <details class="border-t border-gray-200 text-[12px] dark:border-gray-700">
    <summary class="cursor-pointer px-3 py-2 text-gray-600 font-semibold dark:text-gray-300 focus-visible:outline-2 focus-visible:outline-blue-500">
      {{ t('components.pc.etron.Triggers.title') }}
    </summary>
    <div class="flex flex-col gap-2 px-3 pb-3">
      <p class="text-gray-500 leading-snug dark:text-gray-400">
        {{ t('components.pc.etron.Triggers.intro') }}
      </p>
      <h4 class="text-[11px] text-gray-500 font-semibold tracking-wide uppercase dark:text-gray-400">
        {{ t('components.pc.etron.Triggers.hours') }}
      </h4>
      <ul class="flex flex-wrap gap-x-3 gap-y-0.5 font-mono">
        <li v-for="h in hours" :key="h.id" v-tooltip="t(`data.etronTriggers.hours.${h.id}`)" :class="tone(h.sign)">
          {{ h.hour }} h {{ arrows(h.sign, h.tier) }}
        </li>
      </ul>
      <h4 class="text-[11px] text-gray-500 font-semibold tracking-wide uppercase dark:text-gray-400">
        {{ t('components.pc.etron.Triggers.actions') }}
      </h4>
      <ul class="flex flex-col gap-1">
        <li v-for="a in actions" :key="a.def.id" class="flex gap-2">
          <span class="w-8 shrink-0 text-[11px] font-bold font-mono" :class="tone(a.def.sign)">{{ arrows(a.def.sign, a.def.tier) }}</span>
          <span class="min-w-0 leading-snug">
            {{ t(`data.etronTriggers.${a.def.id}.hint`, { n: a.def.count, minutes: a.minutes }) }}
            <span v-if="a.left" class="block text-gray-500 font-mono dark:text-gray-400">{{ t('components.pc.etron.Triggers.sleeping', { n: a.left }) }}</span>
          </span>
        </li>
      </ul>
    </div>
  </details>
</template>
