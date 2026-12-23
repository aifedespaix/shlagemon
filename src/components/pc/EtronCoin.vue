<script setup lang="ts">
import type { EtronPeriod, MarketEvent } from '~/utils/etronCoin'
import { markersFor, seriesFor } from '~/utils/etronCoin'
import { formatCompact } from '~/utils/formatCompact'

/**
 * Étron Coin: the market of Étron Muscle's crypto. A column of market events
 * on the left, the price chart with a period selector, the player's position
 * and the order ticket on the right. On a narrow window the events move to
 * their own tab. The market keeps moving while the player is away.
 */
const { t, locale } = useI18n()
const market = useEtronStore()

market.sync()
useIntervalFn(() => market.sync(), 2000)
const clock = ref(Date.now())
useIntervalFn(() => {
  clock.value = Date.now()
}, 1000)

const root = ref<HTMLElement | null>(null)
const { width } = useElementSize(root)
const narrow = computed(() => width.value > 0 && width.value < 720)

const period = ref<EtronPeriod>('h10')
const PERIODS: EtronPeriod[] = ['h1', 'h10', 'd2', 'm1']
const tab = ref<'market' | 'events'>('market')
const selected = ref<MarketEvent | null>(null)

const points = computed(() => seriesFor(period.value, {
  minutes: market.minutes,
  fiveMinutes: market.fiveMinutes,
  hours: market.hours,
}, market.price, clock.value))
const markers = computed(() => markersFor(market.events, period.value, clock.value))
const change = computed(() => {
  const first = points.value[0]?.[1] ?? market.price
  return market.price / first - 1
})
const nf = computed(() => new Intl.NumberFormat(locale.value, { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
const nf0 = computed(() => ({
  format: (n: number) => formatCompact(n, locale.value),
}))
const active = computed(() => market.events.filter(e => clock.value < e.end).length)

function pick(event: MarketEvent) {
  selected.value = selected.value === event
    ? null
    : event
  if (narrow.value && selected.value)
    tab.value = 'market'
}
</script>

<template>
  <div ref="root" class="h-full min-h-0 flex flex-col bg-gray-50 text-gray-900 dark:bg-gray-950 dark:text-gray-100">
    <div v-if="narrow" class="flex border-b border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900" role="tablist">
      <button
        v-for="id in (['market', 'events'] as const)"
        :key="id"
        type="button"
        role="tab"
        class="min-h-10 flex-1 border-b-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-blue-500 focus-visible:-outline-offset-2"
        :class="tab === id ? 'border-teal-600 text-gray-900 dark:text-gray-100' : 'border-transparent text-gray-500 dark:text-gray-400'"
        :aria-selected="tab === id"
        @click="tab = id"
      >
        {{ t(`components.pc.EtronCoin.tabs.${id}`) }}
        <span v-if="id === 'events' && active" class="ml-1 rounded-full bg-teal-600 px-1.5 text-[11px] text-white">{{ active }}</span>
      </button>
    </div>
    <div class="min-h-0 flex flex-1">
      <aside
        v-show="!narrow || tab === 'events'"
        class="tiny-scrollbar min-h-0 flex flex-col overflow-y-auto border-r border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900"
        :class="narrow ? 'flex-1' : 'w-64 shrink-0'"
        :aria-label="t('components.pc.EtronCoin.events')"
      >
        <h3 v-if="!narrow" class="px-3 pb-1 pt-3 text-[11px] text-gray-500 font-semibold tracking-wide uppercase dark:text-gray-400">
          {{ t('components.pc.EtronCoin.events') }}
        </h3>
        <PcEtronEvents :events="market.events" :now="clock" :price="market.price" :selected="selected" @pick="pick" />
      </aside>
      <main v-show="!narrow || tab === 'market'" class="tiny-scrollbar min-h-0 min-w-0 flex flex-1 flex-col gap-3 overflow-y-auto p-3">
        <header class="flex flex-wrap items-end justify-between gap-2">
          <div class="flex flex-col">
            <span class="text-xs text-gray-500 dark:text-gray-400">{{ t('components.pc.EtronCoin.pair') }}</span>
            <span class="flex items-baseline gap-2">
              <b class="text-2xl font-semibold font-mono tabular-nums">{{ nf.format(market.price) }}</b>
              <span class="text-xs text-gray-500 dark:text-gray-400">{{ t('components.pc.EtronCoin.perShare') }}</span>
            </span>
            <span class="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[13px]" data-test="etron-holding">
              <template v-if="market.shares > 0">
                <span>{{ t('components.pc.EtronCoin.holding') }} <b class="text-base font-mono tabular-nums">{{ nf0.format(market.shares) }}</b> {{ t('components.pc.EtronCoin.sharesUnit', market.shares) }}</span>
                <span class="text-gray-500 dark:text-gray-400">· {{ t('components.pc.EtronCoin.worth') }} <b class="font-mono tabular-nums">{{ nf0.format(market.value) }}</b> SD</span>
                <span class="font-semibold font-mono tabular-nums" :class="market.gain >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'">
                  {{ market.gain >= 0 ? '▲ +' : '▼ −' }}{{ nf0.format(Math.abs(market.gain)) }} SD
                </span>
              </template>
              <span v-else class="text-gray-500 dark:text-gray-400">{{ t('components.pc.EtronCoin.none') }}</span>
            </span>
          </div>
          <div class="flex flex-col items-end gap-1.5">
            <span
              class="rounded-md px-2 py-0.5 text-[12.5px] font-semibold font-mono"
              :class="change >= 0 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'"
            >
              {{ change >= 0 ? '▲' : '▼' }} {{ `${change >= 0 ? '+' : '−'}${Math.abs(change * 100).toFixed(1)}` }} %
              <span class="font-normal">{{ t('components.pc.EtronCoin.over', { period: t(`components.pc.etron.periods.${period}`) }) }}</span>
            </span>
            <div class="inline-flex gap-0.5 rounded-lg bg-gray-200 p-0.5 dark:bg-gray-800" role="group" :aria-label="t('components.pc.EtronCoin.period')">
              <button
                v-for="p in PERIODS"
                :key="p"
                type="button"
                class="min-h-7 rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-blue-500"
                :class="period === p ? 'bg-white text-gray-900 shadow-sm dark:bg-gray-700 dark:text-gray-100' : 'text-gray-600 dark:text-gray-400'"
                :aria-pressed="period === p"
                @click="period = p"
              >
                {{ t(`components.pc.etron.periods.${p}`) }}
              </button>
            </div>
          </div>
        </header>
        <PcEtronWhy :events="market.events" :now="clock" :selected="selected" @pick="pick" />
        <PcEtronChart
          :points="points"
          :period="period"
          :now="clock"
          :average="market.shares > 0 ? market.average : 0"
          :markers="markers"
          :selected="selected"
          :height="narrow ? 200 : 230"
          @pick="pick"
        />
        <div class="grid items-start gap-3" :class="narrow ? 'grid-cols-1' : 'grid-cols-2'">
          <PcEtronPosition />
          <PcEtronTicket />
        </div>
        <p class="text-[11px] text-gray-500 leading-snug dark:text-gray-400">
          {{ t('components.pc.EtronCoin.disclaimer') }}
        </p>
      </main>
    </div>
  </div>
</template>
