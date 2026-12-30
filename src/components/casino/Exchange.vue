<script setup lang="ts">
import type { CasinoCurrency } from '~/utils/casino/economy'
import {
  chipDollars,
  CHIPS_TO_DOLLARS_CAP,
  chipsPerUnit,
  courseTrend,
  dollarsForChips,
  FEE_BUY,
  RATE_OUT,
  todayDollars,
} from '~/utils/casino/economy'
import { dayKey } from '~/utils/dayKey'
import { formatCompact } from '~/utils/formatCompact'

/**
 * Guichet : un comptoir de change. Deux onglets (acheter des jetons, encaisser),
 * « je donne », « je reçois », puis un seul bouton qui dit ce qui va se passer.
 * Sur téléphone ce bouton reste tout en bas.
 */
const emit = defineEmits<{ (e: 'exchanged', kind: 'in' | 'out'): void, (e: 'play'): void }>()
const casino = useCasinoStore()
const sfx = usePcSfx()
const { t, locale } = useI18n()

const key = computed(() => dayKey(Date.now()))
const level = computed(() => casino.level)

const COINS: { id: CasinoCurrency, icon: string, tone: string }[] = [
  { id: 'shlagidiamond', icon: 'i-mdi:diamond-stone', tone: 'text-sky-500' },
  { id: 'shlagpur', icon: 'i-mdi:toilet', tone: 'text-emerald-600 dark:text-emerald-400' },
  { id: 'shlagidolar', icon: 'i-mdi:currency-usd', tone: 'text-amber-500' },
]
const tab = ref<'in' | 'out'>('in')
const coin = ref<CasinoCurrency>('shlagidiamond')
const qty = ref(0)
const detail = ref(false)
/** Dernier échange de la visite, confirmé à l'écran jusqu'au prochain geste. */
const done = ref<{ kind: 'in' | 'out', got: number } | null>(null)

const isOut = computed(() => tab.value === 'out')
/** Plafond de la quantité : le portefeuille, et pour les jetons le plafond du jour. */
const maxQty = computed(() => isOut.value
  ? Math.min(casino.chips, casino.dollarCapLeft)
  : casino.owned(coin.value))

watch(maxQty, () => {
  qty.value = Math.min(qty.value, maxQty.value)
})

/** Les surplus partent d'un bloc ; l'argent liquide, lui, est laissé à zéro. */
function fill(id: CasinoCurrency) {
  return id === 'shlagidolar'
    ? 0
    : casino.owned(id)
}

/** Valeur de départ : le dernier échange, sinon ce qui est le plus inutile (diamants, ShlagPurs). */
function applyDefaults() {
  const last = casino.lastExchange
  if (last?.side === 'chips' && Math.min(casino.chips, casino.dollarCapLeft) > 0) {
    tab.value = 'out'
    qty.value = Math.min(last.qty, maxQty.value)
    return
  }
  const lastCoin = COINS.find(c => c.id === last?.side && casino.owned(c.id) > 0)?.id
  coin.value = lastCoin ?? COINS.find(c => casino.owned(c.id) > 0)?.id ?? 'shlagidiamond'
  qty.value = lastCoin && last && coin.value !== 'shlagidolar'
    ? Math.min(last.qty, casino.owned(lastCoin))
    : fill(coin.value)
}
applyDefaults()

function setTab(next: 'in' | 'out') {
  if (tab.value === next)
    return
  tab.value = next
  done.value = null
  qty.value = next === 'out'
    ? maxQty.value
    : fill(coin.value)
  sfx.play(next === 'out' && casino.dollarCapLeft <= 0
    ? 'czDeny'
    : 'czPick')
}

function choose(id: CasinoCurrency) {
  done.value = null
  if (coin.value !== id) {
    coin.value = id
    qty.value = fill(id)
  }
  sfx.play('czPick')
}

function setQty(v: number) {
  done.value = null
  const next = Math.min(Math.max(0, Math.floor(v) || 0), maxQty.value)
  if (next !== qty.value)
    sfx.play('czStep')
  qty.value = next
}

function onType(e: Event) {
  const input = e.target as HTMLInputElement
  setQty(Number(input.value.replace(/\D/g, '')))
  input.value = String(qty.value)
}

const n = (v: number) => formatCompact(Math.floor(v), locale.value)
const fmt = (v: number, digits = 1) => new Intl.NumberFormat(locale.value, { maximumFractionDigits: digits }).format(v)
const shortName = (id: CasinoCurrency) => t(`components.casino.Exchange.short.${id}`)
/** Nom d'une monnaie accordé à la quantité, pour les phrases. */
function unitName(id: CasinoCurrency, count: number) {
  return t(`components.casino.Exchange.${count > 1
    ? 'many'
    : 'one'}.${id}`)
}
const outUnit = computed(() => t(isOut.value ? 'components.casino.Exchange.dollars' : 'components.casino.Exchange.chipsUnit'))

const preview = computed(() => {
  const q = qty.value
  if (q <= 0)
    return { gross: 0, fee: 0, net: 0 }
  if (isOut.value) {
    const gross = Math.floor(q * chipDollars(level.value))
    const net = dollarsForChips(q, level.value)
    return { gross, fee: gross - net, net }
  }
  const dollars = q * todayDollars(coin.value, level.value, key.value)
  const gross = Math.floor(dollars / chipDollars(level.value))
  const net = casino.previewChips(coin.value, q)
  return { gross, fee: gross - net, net }
})

/** « 1 diamant = 35 jetons » (ou « 1,7 ShlagPurs = 1 jeton »), tendance et frais compris. */
const rate = computed(() => {
  if (isOut.value) {
    return t('components.casino.Exchange.feeOut', {
      pct: Math.round((1 - RATE_OUT) * 100),
    })
  }
  const per = chipsPerUnit(coin.value, level.value, key.value)
  const base = per >= 1
    ? t('components.casino.Exchange.rateIn', {
        unit: unitName(coin.value, 1),
        v: fmt(per, per < 10
          ? 1
          : 0),
      })
    : t('components.casino.Exchange.rateInSmall', {
        n: fmt(1 / per),
        unit: unitName(coin.value, 2),
      })
  const trend = coin.value === 'shlagidolar'
    ? ''
    : `${{
      up: '▲',
      down: '▼',
      flat: '—',
    }[courseTrend(coin.value, key.value)]} ${t(`components.casino.Exchange.trend.${courseTrend(coin.value, key.value)}`)}`
  return [
    `${base} ${trend}`.trim(),
    t('components.casino.Exchange.feeIn', {
      pct: Math.round(FEE_BUY * 100),
    }),
  ].join(', ')
})

const canDo = computed(() => qty.value > 0 && preview.value.net > 0)

const buttonLabel = computed(() => {
  if (!canDo.value) {
    if (isOut.value && casino.chips > 0 && casino.dollarCapLeft <= 0)
      return t('components.casino.Exchange.capReached')
    if (maxQty.value < 1)
      return t('components.casino.Exchange.nothing')
    return t('components.casino.Exchange.pickQty')
  }
  return t(`components.casino.Exchange.${isOut.value ? 'cashOut' : 'swap'}`, {
    n: n(qty.value),
    from: isOut.value
      ? ''
      : unitName(coin.value, qty.value),
    to: n(preview.value.net),
  })
})

function confirm() {
  if (!canDo.value) {
    sfx.play('czDeny')
    return
  }
  const out = isOut.value
  const got = out
    ? casino.exchangeOut(qty.value).dollars
    : casino.exchangeIn(coin.value, qty.value)
  sfx.play(out ? 'czCashOut' : 'czExchange')
  qty.value = 0
  done.value = {
    kind: out ? 'out' : 'in',
    got,
  }
  emit('exchanged', out ? 'out' : 'in')
}

/** Raccourci : tous les diamants et ShlagPurs d'un coup, l'argent liquide reste intact. */
const surplusChips = computed(() => (['shlagidiamond', 'shlagpur'] as const)
  .reduce((sum, c) => sum + casino.previewChips(c, casino.owned(c)), 0))
function exchangeSurplus() {
  if (surplusChips.value <= 0) {
    sfx.play('czDeny')
    return
  }
  let got = 0
  for (const c of ['shlagidiamond', 'shlagpur'] as const) {
    if (casino.owned(c) > 0)
      got += casino.exchangeIn(c, casino.owned(c))
  }
  sfx.play('czExchange')
  qty.value = 0
  done.value = { kind: 'in', got }
  emit('exchanged', 'in')
}
</script>

<template>
  <div class="mx-auto max-w-lg w-full flex flex-1 flex-col gap-2 [@container(min-width:860px)]:mx-0 [@container(min-width:860px)]:w-[32rem] [@container(min-width:860px)]:flex-none [@container(min-width:860px)]:gap-2" md="gap-3">
    <div class="grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800" role="tablist">
      <button
        v-for="id in (['in', 'out'] as const)"
        :key="id"
        type="button"
        role="tab"
        :aria-selected="tab === id"
        class="min-h-10 rounded-lg px-2 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-amber-500"
        :class="tab === id ? 'bg-emerald-900 text-amber-200' : 'hover:bg-gray-200 dark:hover:bg-gray-700'"
        :data-testid="`casino-tab-${id}`"
        @click="setTab(id)"
      >
        {{ t(`components.casino.Exchange.tab.${id}`) }}
      </button>
    </div>

    <section class="border border-gray-200 rounded-2xl p-2 dark:border-gray-700" md="p-3">
      <h3 class="mb-1.5 flex justify-between gap-2 text-xs text-gray-600 font-bold dark:text-gray-300">
        <span>{{ t('components.casino.Exchange.give') }}</span>
        <span data-testid="casino-balance">{{ t('components.casino.Exchange.have', { n: n(casino.chips) }) }}</span>
      </h3>
      <div v-if="!isOut" class="grid grid-cols-3 mb-2 gap-1.5" role="radiogroup" :aria-label="t('components.casino.Exchange.give')">
        <button
          v-for="c in COINS"
          :key="c.id"
          type="button"
          role="radio"
          :aria-checked="coin === c.id"
          :disabled="casino.owned(c.id) <= 0"
          class="flex flex-col items-center border-2 rounded-xl px-1 py-1 transition disabled:cursor-default disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-amber-500"
          :class="coin === c.id ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40' : 'border-gray-200 dark:border-gray-700'"
          @click="choose(c.id)"
        >
          <span :class="[c.icon, c.tone]" class="h-6 w-6" aria-hidden="true" />
          <b class="text-base leading-tight tabular-nums">{{ n(casino.owned(c.id)) }}</b>
          <span class="text-[11px] text-gray-600 leading-tight dark:text-gray-300">{{ shortName(c.id) }}</span>
        </button>
      </div>
      <div class="flex gap-2">
        <input
          type="text"
          inputmode="numeric"
          class="min-w-0 flex-1 border border-gray-200 rounded-xl bg-gray-50 py-1 text-center text-2xl font-extrabold tabular-nums dark:border-gray-700 dark:bg-gray-800"
          :aria-label="t('components.casino.Exchange.amount')"
          :value="qty"
          data-testid="casino-qty"
          @change="onType"
          @input="onType"
        >
        <button type="button" class="quick" :disabled="maxQty < 1" @click="setQty(maxQty / 2)">
          {{ t('components.casino.Exchange.half') }}
        </button>
        <button type="button" class="quick" :disabled="maxQty < 1" @click="setQty(maxQty)">
          {{ t('components.casino.Exchange.everything') }}
        </button>
      </div>
      <input
        type="range"
        class="mt-2 h-6 w-full accent-emerald-700 [@media(max-height:700px)]:hidden dark:accent-amber-400"
        min="0"
        :max="maxQty"
        :value="qty"
        :disabled="maxQty < 1"
        :aria-label="t('components.casino.Exchange.amount')"
        @input="setQty(Number(($event.target as HTMLInputElement).value))"
      >
    </section>

    <section class="rounded-2xl bg-emerald-50 px-3 py-2 text-center dark:bg-emerald-950/50" md="py-3" aria-live="polite">
      <h3 class="text-xs text-gray-600 font-bold dark:text-gray-300">
        {{ t('components.casino.Exchange.get') }}
      </h3>
      <p class="text-3xl font-black leading-tight tabular-nums" data-testid="casino-get">
        {{ n(preview.net) }} <span class="text-sm font-bold">{{ outUnit }}</span>
      </p>
      <p class="mt-0.5 text-xs text-gray-600 dark:text-gray-300">
        {{ rate }} ·
        <button type="button" class="font-semibold underline underline-offset-2" :aria-expanded="detail" @click="detail = !detail">
          {{ t(detail ? 'components.casino.Exchange.hide' : 'components.casino.Exchange.detail') }}
        </button>
      </p>
      <p v-if="detail" class="text-xs text-gray-600 dark:text-gray-300">
        {{ t('components.casino.Exchange.breakdown', { gross: n(preview.gross), fee: n(preview.fee), unit: outUnit }) }}
      </p>
      <template v-if="isOut">
        <div class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" aria-hidden="true">
          <div class="h-full bg-amber-500" :style="{ width: `${100 * casino.dollarCapLeft / CHIPS_TO_DOLLARS_CAP}%` }" />
        </div>
        <p class="mt-1 text-xs text-gray-600 dark:text-gray-300">
          {{ t('components.casino.Exchange.cap', { left: casino.dollarCapLeft, max: CHIPS_TO_DOLLARS_CAP }) }}
        </p>
      </template>
    </section>

    <div v-if="done" class="flex items-center justify-between gap-2 border border-emerald-500/50 rounded-xl bg-emerald-50 px-3 py-1.5 text-sm font-semibold dark:bg-emerald-950/50" role="status">
      <span>{{ t(`components.casino.Exchange.done.${done.kind}`, { n: n(done.got) }) }}</span>
      <button v-if="done.kind === 'in'" type="button" class="shrink-0 rounded-lg bg-emerald-900 px-3 py-1.5 text-amber-200" @click="emit('play')">
        {{ t('components.casino.Exchange.play') }}
      </button>
    </div>

    <!-- Téléphone : tout en bas du guichet. PC : sous le résultat, avec de l'air. -->
    <div class="dock sticky bottom-0 mt-auto flex flex-col items-center gap-2 bg-white pt-2 [@container(min-width:860px)]:static [@container(min-width:860px)]:mt-0 [@container(min-width:860px)]:bg-transparent dark:bg-gray-900 [@container(min-width:860px)]:pt-3 [@container(min-width:860px)]:dark:bg-transparent">
      <button
        v-if="!isOut && !done && surplusChips > 0"
        type="button"
        class="px-2 py-1 text-xs font-semibold underline underline-offset-4 [@container(min-width:860px)]:order-2"
        md="text-sm"
        @click="exchangeSurplus"
      >
        {{ t('components.casino.Exchange.all', { n: n(surplusChips) }) }}
      </button>
      <button
        type="button"
        class="min-h-14 w-full border-2 rounded-2xl px-4 py-2 text-base font-extrabold transition focus-visible:outline-2 focus-visible:outline-amber-300"
        :class="canDo
          ? 'border-amber-400 bg-emerald-900 text-amber-200 hover:bg-emerald-800'
          : 'cursor-not-allowed border-dashed border-gray-300 bg-gray-100 text-gray-500 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-400'"
        :aria-disabled="!canDo"
        data-testid="casino-swap"
        @click="confirm"
      >
        {{ buttonLabel }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.quick {
  border: 1px solid rgb(156 163 175 / 0.4);
  border-radius: 0.75rem;
  padding: 0 0.875rem;
  font-size: 0.8125rem;
  font-weight: 700;
}
.quick:disabled {
  opacity: 0.4;
}
</style>
