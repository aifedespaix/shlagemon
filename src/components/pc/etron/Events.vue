<script setup lang="ts">
import type { MarketEvent } from '~/utils/etronCoin'
import { ETRC_TIERS, eventPhase, eventResult, eventTarget } from '~/utils/etronCoin'
import { translateEtron } from '~/utils/etronNotify'

/**
 * Market events, newest first: what is announced, what is running, and what
 * happened once it is over. Each shows its direction, its strength and its
 * duration, so the player can bet on the news.
 */
const props = defineProps<{
  events: readonly MarketEvent[]
  now: number
  price: number
  selected?: MarketEvent | null
}>()
const emit = defineEmits<{ pick: [event: MarketEvent] }>()

const { t } = useI18n()

const rows = computed(() => [...props.events].sort((a, b) => b.at - a.at).map((e) => {
  const phase = eventPhase(e, props.now)
  const minutes = ETRC_TIERS[e.tier].minutes
  const pct = (n: number) => `${n >= 0
    ? '+'
    : '−'}${Math.abs(n * 100).toFixed(1).replace('.', ',')} %`
  let status: string
  let progress = 0
  if (phase === 'announced') {
    status = t('components.pc.etron.Events.announced', {
      n: Math.max(1, Math.ceil((e.start - props.now) / 60_000)),
    })
  }
  else if (phase === 'running') {
    progress = (props.now - e.start) / (e.end - e.start)
    status = t('components.pc.etron.Events.running', {
      move: pct(e.from
        ? props.price / e.from - 1
        : 0),
      minutes,
    })
  }
  else {
    status = t('components.pc.etron.Events.done', {
      move: pct(eventResult(e) ?? 0),
    })
  }
  return {
    event: e,
    news: translateEtron(e.key, e.params),
    cause: e.cause
      ? translateEtron(e.cause, e.params)
      : '',
    phase,
    status,
    progress,
    arrows: (e.sign > 0
      ? '▲'
      : '▼').repeat(e.tier),
    target: phase === 'done'
      ? ''
      : t('components.pc.etron.Events.target', {
          move: pct(eventTarget(e)),
          minutes,
        }),
  }
}))
</script>

<template>
  <div class="flex flex-col">
    <p class="border-b border-gray-200 px-3 py-2 text-[11.5px] text-gray-500 leading-snug dark:border-gray-700 dark:text-gray-400">
      {{ t('components.pc.etron.Events.legend') }}
    </p>
    <p v-if="!rows.length" class="px-3 py-4 text-xs text-gray-500 dark:text-gray-400">
      {{ t('components.pc.etron.Events.empty') }}
    </p>
    <button
      v-for="row in rows"
      :key="row.event.at + row.event.key"
      type="button"
      class="w-full flex gap-2 border-0 border-b border-gray-100 px-3 py-2.5 text-left transition-colors dark:border-gray-800 hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-blue-500 dark:hover:bg-gray-800 focus-visible:-outline-offset-2"
      :class="selected === row.event ? 'bg-gray-100 dark:bg-gray-800' : ''"
      :aria-pressed="selected === row.event"
      @click="emit('pick', row.event)"
    >
      <span class="w-8 shrink-0 pt-0.5 text-[11px] font-bold leading-tight font-mono" :class="row.event.sign > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'">
        {{ row.arrows }}
      </span>
      <span class="min-w-0 flex flex-col gap-1">
        <span class="text-[13px] leading-snug">{{ row.news }}</span>
        <span v-if="row.event.source && row.event.source !== 'news'" class="w-fit rounded px-1.5 text-[10.5px] font-semibold" :class="row.event.source === 'action' ? 'bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300' : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'">
          {{ t(`components.pc.etron.Events.source.${row.event.source}`) }}
        </span>
        <span v-if="row.cause" class="text-[11.5px] text-gray-500 leading-snug dark:text-gray-400">{{ row.cause }}</span>
        <span class="text-[11.5px] font-mono" :class="row.phase === 'running' ? (row.event.sign > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400') : 'text-gray-500 dark:text-gray-400'">{{ row.status }}</span>
        <span v-if="row.phase === 'running'" class="h-0.5 overflow-hidden rounded bg-gray-200 dark:bg-gray-700">
          <span class="block h-full" :class="row.event.sign > 0 ? 'bg-emerald-500' : 'bg-rose-500'" :style="{ width: `${Math.round(row.progress * 100)}%` }" />
        </span>
        <span v-if="row.target" class="text-[11.5px] text-gray-500 font-mono dark:text-gray-400">{{ row.target }}</span>
      </span>
    </button>
    <PcEtronTriggers :now="now" />
  </div>
</template>
