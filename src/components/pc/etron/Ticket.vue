<script setup lang="ts">
import { averageAfter, checkOrder, costFor, ETRC_FEE, maxShares, parseQuantity, proceedsFor } from '~/utils/etronCoin'

/**
 * Order ticket: buy or sell any quantity, typed or built with the quick
 * controls (− / + stepper, additive +10 / +100 / +1 000 chips, 25 % / 50 % /
 * max shares of what is possible, slider). What it costs or brings, the
 * new average price and the fee are shown before validating, and an order the
 * cash or the shares cannot cover is refused with the reason.
 */
const { t, locale } = useI18n()
const market = useEtronStore()
const game = useGameStore()
const sfx = usePcSfx()

type Side = 'buy' | 'sell'
const side = ref<Side>('buy')
const text = ref('10')
const feedback = ref('')

const nf = computed(() => new Intl.NumberFormat(locale.value, { minimumFractionDigits: 2, maximumFractionDigits: 2 }))
const nf0 = computed(() => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 0 }))
function signed(n: number) {
  return `${n >= 0
    ? '+'
    : '−'}${nf.value.format(Math.abs(n))}`
}

const buying = computed(() => side.value === 'buy')
/** Most shares the order can reach: the cash buys, the holding sells. */
const limit = computed(() => buying.value
  ? maxShares(game.shlagidolar, market.price)
  : market.shares)
const count = computed(() => parseQuantity(text.value))
const problem = computed(() => checkOrder(side.value, count.value, game.shlagidolar, market.shares, market.price))
/** Valid orders only show their numbers. */
const valid = computed(() => problem.value === null)

const cost = computed(() => costFor(count.value, market.price))
const proceeds = computed(() => proceedsFor(count.value, market.price))
const fee = computed(() => Math.round(count.value * market.price * ETRC_FEE * 100) / 100)
const newAverage = computed(() => averageAfter(market.shares, market.average, count.value, market.price))
const realised = computed(() => count.value * (market.price - market.average) - fee.value)

function set(n: number) {
  text.value = String(Math.max(0, Math.floor(n)))
  feedback.value = ''
}
/** Adds (or removes when negative) to the quantity typed, kept within 0 and the limit. */
function add(k: number) {
  set(Math.min(Math.max(count.value + k, 0), Math.max(limit.value, 0)))
}
/** Sets the quantity to a share of the most the order can reach. */
function part(ratio: number) {
  set(Math.max(Math.floor(limit.value * ratio), limit.value > 0
    ? 1
    : 0))
}
const chip = 'min-h-10 min-w-12 flex-1 border border-gray-200 rounded-md px-2 text-[13px] font-semibold font-mono tabular-nums transition-colors dark:border-gray-700 disabled:opacity-40 hover:bg-gray-100 dark:hover:bg-gray-800 focus-visible:outline-2 focus-visible:outline-blue-500'
const step = 'size-10 shrink-0 border border-gray-200 rounded-md text-lg font-semibold leading-none transition-colors dark:border-gray-700 disabled:opacity-40 hover:bg-gray-100 dark:hover:bg-gray-800 focus-visible:outline-2 focus-visible:outline-blue-500'
const slider = computed({
  get: () => limit.value > 0
    ? Math.min(100, Math.round(count.value / limit.value * 100))
    : 0,
  set: (v: number) => v <= 0
    ? set(0)
    : part(v / 100),
})
function setSide(s: Side) {
  side.value = s
  feedback.value = ''
}
/** Keeps digits only while typing, so a stray letter never lands. */
function onInput(event: Event) {
  const input = event.target as HTMLInputElement
  text.value = input.value.replace(/\D/g, '')
  feedback.value = ''
}

function submit() {
  if (!valid.value)
    return
  const n = count.value
  if (buying.value) {
    const at = market.price
    if (market.buy(n)) {
      sfx.play('gCoin')
      feedback.value = t('components.pc.etron.Ticket.bought', {
        n: nf0.value.format(n),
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
        n: nf0.value.format(n),
        amount: nf0.value.format(received),
        gain: signed(gain),
      })
    }
  }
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
    <div class="flex flex-col gap-1">
      <label for="etron-qty" class="text-[11px] text-gray-500 dark:text-gray-400">{{ t('components.pc.etron.Ticket.quantity') }}</label>
      <div class="flex items-center gap-1.5">
        <button type="button" :class="step" :aria-label="t('components.pc.etron.Ticket.less')" :disabled="count < 1" @click="add(-1)">
          −
        </button>
        <input
          id="etron-qty"
          :value="text"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          class="[min-width:0] min-h-10 flex-1 border rounded-md bg-transparent px-3 text-center text-base font-semibold font-mono tabular-nums focus-visible:outline-2 focus-visible:outline-blue-500"
          :class="problem && problem !== 'empty' ? 'border-rose-500' : 'border-gray-200 dark:border-gray-700'"
          :aria-invalid="problem !== null && problem !== 'empty'"
          aria-describedby="etron-qty-help"
          @focus="($event.target as HTMLInputElement).select()"
          @input="onInput"
          @keydown.enter="submit"
        >
        <button type="button" :class="step" :aria-label="t('components.pc.etron.Ticket.more')" :disabled="count >= limit" @click="add(1)">
          +
        </button>
      </div>
      <input v-model.number="slider" type="range" min="0" max="100" step="1" class="w-full accent-teal-600" :disabled="limit < 1" :aria-label="t('components.pc.etron.Ticket.slider')">
    </div>
    <div class="flex flex-col gap-1">
      <span class="text-[11px] text-gray-500 dark:text-gray-400">{{ t('components.pc.etron.Ticket.addTitle') }}</span>
      <div class="flex gap-1.5" role="group" :aria-label="t('components.pc.etron.Ticket.addTitle')">
        <button v-for="k in [10, 100, 1000]" :key="k" type="button" :class="chip" :disabled="count >= limit" @click="add(k)">
          +{{ nf0.format(k) }}
        </button>
      </div>
    </div>
    <div class="flex flex-col gap-1">
      <span class="text-[11px] text-gray-500 dark:text-gray-400">{{ buying ? t('components.pc.etron.Ticket.partBuy') : t('components.pc.etron.Ticket.partSell') }}</span>
      <div class="flex gap-1.5" role="group" :aria-label="t('components.pc.etron.Ticket.lot')">
        <button type="button" :class="chip" :disabled="limit < 1" @click="part(0.25)">
          25 %
        </button>
        <button type="button" :class="chip" :disabled="limit < 1" @click="part(0.5)">
          50 %
        </button>
        <button type="button" class="border-teal-600 text-teal-700 dark:text-teal-300" :class="[chip]" :disabled="limit < 1" @click="set(limit)">
          {{ buying ? t('components.pc.etron.Ticket.max') : t('components.pc.etron.Ticket.all') }}
        </button>
      </div>
    </div>
    <p id="etron-qty-help" class="min-h-4 text-xs" :class="problem && problem !== 'empty' ? 'text-rose-700 dark:text-rose-400' : 'text-gray-500 dark:text-gray-400'" :role="problem && problem !== 'empty' ? 'alert' : undefined">
      <template v-if="problem === 'cash'">
        {{ t('components.pc.etron.Ticket.tooPoor', { max: nf0.format(limit) }) }}
      </template>
      <template v-else-if="problem === 'shares'">
        {{ t('components.pc.etron.Ticket.tooMany', { max: nf0.format(limit) }) }}
      </template>
      <template v-else>
        {{ buying ? t('components.pc.etron.Ticket.canBuy', { max: nf0.format(limit) }) : t('components.pc.etron.Ticket.canSell', { max: nf0.format(limit) }) }}
      </template>
    </p>
    <div v-if="valid" class="flex flex-col gap-0.5 text-[12.5px] text-gray-500 dark:text-gray-400">
      <template v-if="buying">
        <span>{{ t('components.pc.etron.Ticket.line', { n: nf0.format(count), price: nf.format(market.price), total: nf.format(cost) }) }}</span>
        <span>{{ t('components.pc.etron.Ticket.after', { shares: nf0.format(market.shares + count), average: nf.format(newAverage) }) }}</span>
        <span>{{ t('components.pc.etron.Ticket.balance', { amount: nf.format(game.shlagidolar - cost) }) }}</span>
        <span>{{ t('components.pc.etron.Ticket.noFee') }}</span>
      </template>
      <template v-else>
        <span>{{ t('components.pc.etron.Ticket.line', { n: nf0.format(count), price: nf.format(market.price), total: nf.format(count * market.price) }) }}</span>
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
      :disabled="!valid"
      @click="submit"
    >
      {{ buying
        ? t('components.pc.etron.Ticket.buyAction', { n: nf0.format(count), total: nf0.format(cost) }, count)
        : t('components.pc.etron.Ticket.sellAction', { n: nf0.format(count), total: nf0.format(proceeds) }, count) }}
    </UiButton>
    <p class="min-h-4 text-xs text-teal-700 dark:text-teal-300" role="status">
      {{ feedback }}
    </p>
  </section>
</template>
