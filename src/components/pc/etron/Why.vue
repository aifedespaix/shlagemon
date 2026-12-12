<script setup lang="ts">
import type { MarketEvent } from '~/utils/etronCoin'
import { eventPhase } from '~/utils/etronCoin'
import { translateEtron } from '~/utils/etronNotify'

/**
 * « Why is it moving »: the events that push the price right now, announced
 * or running, with what caused them (an hour on the dot, an action of the
 * player). Touching one shows it on the chart.
 */
const props = defineProps<{
  events: readonly MarketEvent[]
  now: number
  selected?: MarketEvent | null
}>()
const emit = defineEmits<{ pick: [event: MarketEvent] }>()

const { t } = useI18n()

const rows = computed(() => props.events
  .filter(e => eventPhase(e, props.now) !== 'done')
  .sort((a, b) => b.at - a.at)
  .slice(0, 3)
  .map(e => ({
    event: e,
    news: translateEtron(e.key, e.params),
    cause: e.cause
      ? translateEtron(e.cause, e.params)
      : '',
    phase: eventPhase(e, props.now),
  })))
</script>

<template>
  <section class="flex flex-col gap-1 border border-gray-200 rounded-lg bg-white px-3 py-2 dark:border-gray-700 dark:bg-gray-900" :aria-label="t('components.pc.etron.Why.title')">
    <h3 class="text-[11px] text-gray-500 font-semibold tracking-wide uppercase dark:text-gray-400">
      {{ t('components.pc.etron.Why.title') }}
    </h3>
    <p v-if="!rows.length" class="text-[12.5px] text-gray-500 dark:text-gray-400">
      {{ t('components.pc.etron.Why.calm') }}
    </p>
    <button
      v-for="row in rows"
      :key="row.event.at + row.event.key"
      type="button"
      class="flex items-baseline gap-2 rounded px-1 py-0.5 text-left transition-colors hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:bg-gray-800"
      :class="selected === row.event ? 'bg-gray-100 dark:bg-gray-800' : ''"
      :aria-pressed="selected === row.event"
      @click="emit('pick', row.event)"
    >
      <span class="shrink-0 text-[11px] font-bold font-mono" :class="row.event.sign > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'">
        {{ (row.event.sign > 0 ? '▲' : '▼').repeat(row.event.tier) }}
      </span>
      <span class="min-w-0 text-[12.5px] leading-snug">
        {{ row.news }}
        <span v-if="row.cause" class="block text-[11.5px] text-gray-500 dark:text-gray-400">{{ row.cause }}</span>
      </span>
    </button>
  </section>
</template>
