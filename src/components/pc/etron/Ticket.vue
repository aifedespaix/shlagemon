<script setup lang="ts">
import { averageAfter, costFor, ETRC_FEE, maxShares, proceedsFor } from '~/utils/etronCoin'

/**
 * Order ticket: buy or sell by lots of 1, 5, 10, 100 or the most possible,
 * with what it costs, the new average price and the fee shown before
 * validating.
 */
const { t, locale } = useI18n()
const market = useEtronStore()
const game = useGameStore()
const sfx = usePcSfx()

type Side = 'buy' | 'sell'
const side = ref<Side>('buy')
const lot = ref<number | 'max'>(5)
const feedback = ref('')

const nf = computed(() => new Intl.NumberFormat(locale.value, { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
const nf0 = computed(() => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 0 }))
function signed(n: number) {
  return `${n >= 0
    ? '+'
    : '−'}${nf.value.format(Math.abs(n))}`
}

const LOTS = [1, 5, 10, 100] as const
const buying = computed(() => side.value === 'buy')
const limit = computed(() => buying.value
  ? maxShares(game.shlagidolar, market.price)
  : market.shares)
const count = computed(() => lot.value === 'max'
  ? limit.value
  : Math.min(lot.value, limit.value))
const allowed = (n: number) => n <= limit.value

const cost = computed(() => costFor(count.value, market.price))
const proceeds = computed(() => proceedsFor(count.value, market.price))
const fee = computed(() => Math.round(count.value * market.price * ETRC_FEE * 100) / 100)
const newAverage = computed(() => averageAfter(market.shares, market.average, count.value, market.price))
const realised = computed(() => count.value * (market.price - market.average) - fee.value)

function pick(n: number | 'max') {
  lot.value = n
  feedback.value = ''
}
function setSide(s: Side) {
  side.value = s
  feedback.value = ''
}

function submit() {
  const n = count.value
  if (n < 1)
    return
  if (buying.value) {
    const at = market.price
    if (market.buy(n)) {
      sfx.play('gCoin')
      feedback.value = t('components.pc.etron.Ticket.bought', {
        n,
        price: nf.value.format(at),
        average: nf.value.format(market.average),
      })
    }
  }
  else {
    const gain = realised.value
    const received = market.sell(n)
    if (received) {
      sfx.play('gCoin')
      feedback.value = t('components.pc.etron.Ticket.sold', {
        n,
        amount: nf0.value.format(received),
        gain: signed(gain),
      })
    }
  }
  if (lot.value === 'max')
    lot.value = 5
}
</script>

<template>
  <section class="flex flex-col gap-2 border border-gray-200 rounded-lg bg-white p-3 dark:border-gray-700 dark:bg-gray-900" :aria-label="t('components.pc.etron.Ticket.title')">
    <h3 class="text-[11px] text-gray-500 font-semibold tracking-wide uppercase dark:text-gray-400">
      {{ t('components.pc.etron.Ticket.title') }}
    </h3>
    <div class="grid grid-cols-2 overflow-hidden border border-gray-200 rounded-md dark:border-gray-700" role="group" :aria-label="t('components.pc.etron.Ticket.side')">
      <button
        v-for="s in (['buy', 'sell'] as const)"
        :key="s"
        type="button"
        class="min-h-9 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-blue-500 focus-visible:-outline-offset-2"
        :class="side === s ? 'bg-gray-100 text-gray-900 shadow-[inset_0_-2px_0_var(--un-shadow-color,#0d9488)] dark:bg-gray-800 dark:text-gray-100' : 'text-gray-500 dark:text-gray-400'"
        :aria-pressed="side === s"
        @click="setSide(s)"
      >
        {{ t(`components.pc.etron.Ticket.${s}`) }}
      </button>
    </div>
    <div class="flex flex-wrap gap-1.5" role="group" :aria-label="t('components.pc.etron.Ticket.lot')">
      <button
        v-for="n in LOTS"
        :key="n"
        type="button"
        class="min-h-9 min-w-11 border rounded-md px-2.5 text-[13px] font-semibold font-mono transition-colors disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-blue-500"
        :class="lot === n ? 'border-teal-600 text-teal-700 shadow-[inset_0_0_0_1px_#0d9488] dark:text-teal-300' : 'border-gray-200 dark:border-gray-700'"
        :aria-pressed="lot === n"
        :disabled="!allowed(n)"
        @click="pick(n)"
      >
        {{ n }}
      </button>
      <button
        type="button"
        class="min-h-9 min-w-11 border rounded-md px-2.5 text-[13px] font-semibold transition-colors disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-blue-500"
        :class="lot === 'max' ? 'border-teal-600 text-teal-700 shadow-[inset_0_0_0_1px_#0d9488] dark:text-teal-300' : 'border-gray-200 dark:border-gray-700'"
        :aria-pressed="lot === 'max'"
        :disabled="limit < 1"
        @click="pick('max')"
      >
        {{ t('components.pc.etron.Ticket.max') }}
      </button>
    </div>
    <div class="flex flex-col gap-0.5 text-[12.5px] text-gray-500 dark:text-gray-400">
      <template v-if="buying">
        <span>{{ t('components.pc.etron.Ticket.line', { n: count, price: nf.format(market.price), total: nf.format(cost) }) }}</span>
        <span>{{ t('components.pc.etron.Ticket.after', { shares: market.shares + count, average: count ? nf.format(newAverage) : '–' }) }}</span>
        <span>{{ t('components.pc.etron.Ticket.balance', { amount: nf.format(game.shlagidolar - cost) }) }}</span>
        <span>{{ t('components.pc.etron.Ticket.noFee') }}</span>
      </template>
      <template v-else>
        <span>{{ t('components.pc.etron.Ticket.line', { n: count, price: nf.format(market.price), total: nf.format(count * market.price) }) }}</span>
        <span>{{ t('components.pc.etron.Ticket.fee', { fee: nf.format(fee) }) }}</span>
        <span>{{ t('components.pc.etron.Ticket.receive', { amount: nf0.format(proceeds) }) }}</span>
        <span :class="realised >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'">
          {{ t('components.pc.etron.Ticket.realised', { gain: signed(realised) }) }}
        </span>
      </template>
    </div>
    <UiButton
      native-type="button"
      :tone="buying ? 'brand' : 'danger'"
      class="w-full justify-center"
      :disabled="count < 1"
      @click="submit"
    >
      {{ buying
        ? t('components.pc.etron.Ticket.buyAction', { n: count, total: nf0.format(cost) }, count)
        : t('components.pc.etron.Ticket.sellAction', { n: count, total: nf0.format(proceeds) }, count) }}
    </UiButton>
    <p class="min-h-4 text-xs text-teal-700 dark:text-teal-300" role="status">
      {{ feedback }}
    </p>
  </section>
</template>
