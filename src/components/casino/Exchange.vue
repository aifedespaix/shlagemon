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
 * Guichet : trois étapes numérotées. 1) choisir ce qu'on donne, 2) combien,
 * 3) voir ce qu'on reçoit, avec le détail du calcul. Rien n'est caché.
 */
const emit = defineEmits<{ (e: 'exchanged', kind: 'in' | 'out'): void, (e: 'goBoxes'): void }>()
const casino = useCasinoStore()
const sfx = usePcSfx()
const { t, locale } = useI18n()

const key = computed(() => dayKey(Date.now()))
const level = computed(() => casino.level)

type Side = CasinoCurrency | 'chips'
const ROWS: { id: Side, icon: string }[] = [
  { id: 'shlagidiamond', icon: 'i-mdi:diamond-stone' },
  { id: 'shlagpur', icon: 'i-mdi:toilet' },
  { id: 'shlagidolar', icon: 'i-mdi:currency-usd' },
  { id: 'chips', icon: 'i-mdi:poker-chip' },
]
const side = ref<Side>('shlagidiamond')
const qty = ref(0)
/** Évite le « tic » de quantité quand c'est le code qui change la valeur. */
let quiet = true

const isOut = computed(() => side.value === 'chips')
const available = computed(() => isOut.value
  ? casino.chips
  : casino.owned(side.value as CasinoCurrency))
/** Plafond de la quantité : le portefeuille, et pour les jetons le plafond du jour. */
const maxQty = computed(() => isOut.value
  ? Math.min(casino.chips, casino.dollarCapLeft)
  : available.value)

watch(maxQty, () => {
  qty.value = Math.min(qty.value, maxQty.value)
})
watch(qty, () => {
  if (quiet) {
    quiet = false
    return
  }
  sfx.play('czStep')
})

function owns(id: Side) {
  return id === 'chips'
    ? Math.min(casino.chips, casino.dollarCapLeft)
    : casino.owned(id)
}

/** Valeur de départ : le dernier échange, sinon ce qui est le plus inutile (diamants, ShlagPurs). */
function applyDefaults() {
  const last = casino.lastExchange
  const order: Side[] = [
    'shlagidiamond',
    'shlagpur',
    'chips',
    'shlagidolar',
  ]
  const pick = (last && owns(last.side as Side) > 0
    ? last.side as Side
    : undefined)
  ?? order.find(id => owns(id) > 0)
  ?? 'shlagidiamond'
  quiet = true
  side.value = pick
  // Les surplus partent d'un bloc ; l'argent liquide, lui, est laissé à zéro.
  const fill = pick === 'shlagidolar'
    ? 0
    : last && last.side === pick
      ? Math.min(last.qty, owns(pick))
      : owns(pick)
  qty.value = fill
}
applyDefaults()

function choose(id: Side) {
  if (side.value !== id) {
    quiet = true
    side.value = id
    qty.value = id === 'shlagidolar'
      ? 0
      : owns(id)
  }
  if (id === 'chips' && casino.dollarCapLeft <= 0)
    sfx.play('czDeny')
  else
    sfx.play('czPick')
}

const n = (v: number) => formatCompact(Math.floor(v), locale.value)
const fmt = (v: number, digits = 1) => new Intl.NumberFormat(locale.value, { maximumFractionDigits: digits }).format(v)

function rowLabel(id: Side) {
  return t(`components.casino.Exchange.side.${id}`)
}

/** « 1 💎 = 8,6 jetons » (ou « 1 jeton = 25 $ »). */
function rateText(id: Side): string {
  if (id === 'chips') {
    return t('components.casino.Exchange.rateOut', {
      v: fmt(chipDollars(level.value) * RATE_OUT, 0),
    })
  }
  const per = chipsPerUnit(id, level.value, key.value)
  if (per >= 1) {
    return t('components.casino.Exchange.rateIn', {
      unit: rowLabel(id),
      v: fmt(per, per < 10
        ? 1
        : 0),
    })
  }
  return t('components.casino.Exchange.rateInSmall', {
    unit: rowLabel(id),
    n: fmt(1 / per, 1),
  })
}

function trend(id: Side) {
  return id === 'shlagidiamond' || id === 'shlagpur'
    ? courseTrend(id, key.value)
    : null
}

const preview = computed(() => {
  const q = qty.value
  if (q <= 0) {
    return {
      gross: 0,
      fee: 0,
      net: 0,
      unitLabel: '',
    }
  }
  if (isOut.value) {
    const gross = Math.floor(q * chipDollars(level.value))
    const net = dollarsForChips(q, level.value)
    return {
      gross,
      fee: gross - net,
      net,
      unitLabel: '',
    }
  }
  const dollars = q * todayDollars(side.value as CasinoCurrency, level.value, key.value)
  const gross = Math.floor(dollars / chipDollars(level.value))
  const net = casino.previewChips(side.value as CasinoCurrency, q)
  return {
    gross,
    fee: gross - net,
    net,
    unitLabel: '',
  }
})

const canDo = computed(() => qty.value > 0 && preview.value.net > 0)

function presets(p: number) {
  qty.value = Math.floor(maxQty.value * p)
}

function confirm() {
  if (!canDo.value) {
    sfx.play('czDeny')
    return
  }
  const out = isOut.value
  if (out)
    casino.exchangeOut(qty.value)
  else
    casino.exchangeIn(side.value as CasinoCurrency, qty.value)
  sfx.play(out ? 'czCashOut' : 'czExchange')
  quiet = true
  qty.value = 0
  emit('exchanged', out ? 'out' : 'in')
}

/** Libellé du bouton flottant : le résultat de l'échange, en toutes lettres. */
const confirmDetail = computed(() => {
  if (!canDo.value)
    return ''
  return t('components.casino.Exchange.confirmDetail', {
    n: n(qty.value),
    from: rowLabel(side.value).toLowerCase(),
    to: n(preview.value.net),
    unit: t(isOut.value ? 'components.casino.Exchange.dollars' : 'components.casino.Exchange.chipsUnit'),
  })
})
const emptyReason = computed(() => {
  if (isOut.value && casino.chips > 0 && casino.dollarCapLeft <= 0)
    return t('components.casino.Exchange.capReached')
  if (maxQty.value < 1)
    return t('components.casino.Exchange.nothing')
  return t('components.casino.Exchange.pickQty')
})

/** Raccourci : tous les diamants et ShlagPurs d'un coup, l'argent liquide reste intact. */
const surplusChips = computed(() => (['shlagidiamond', 'shlagpur'] as const)
  .reduce((sum, c) => sum + casino.previewChips(c, casino.owned(c)), 0))
function exchangeSurplus() {
  if (surplusChips.value <= 0) {
    sfx.play('czDeny')
    return
  }
  for (const c of ['shlagidiamond', 'shlagpur'] as const) {
    if (casino.owned(c) > 0)
      casino.exchangeIn(c, casino.owned(c))
  }
  sfx.play('czExchange')
  quiet = true
  qty.value = 0
  emit('exchanged', 'in')
}

const totalDollars = computed(() => {
  const g = casino.owned.bind(casino)
  return (['shlagidiamond', 'shlagpur', 'shlagidolar'] as const)
    .reduce((s, c) => s + g(c) * todayDollars(c, level.value, key.value), 0)
})
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="grid gap-3" lg="grid-cols-[1fr_16rem]">
      <div class="flex flex-col gap-3">
        <!-- 1. Ce que je donne -->
        <section class="border border-gray-200 rounded-2xl bg-white/70 p-3 dark:border-gray-700 dark:bg-gray-800/60">
          <h3 class="step-title">
            <span class="step-n">1</span>{{ t('components.casino.Exchange.step1') }}
          </h3>
          <div class="grid grid-cols-2 gap-2" sm="grid-cols-4" role="radiogroup" :aria-label="t('components.casino.Exchange.step1')">
            <button
              v-for="row in ROWS"
              :key="row.id"
              type="button"
              role="radio"
              :aria-checked="side === row.id"
              class="relative min-h-24 flex flex-col items-center gap-0.5 border-2 rounded-2xl px-1.5 py-2 text-center transition focus-visible:outline-2 focus-visible:outline-amber-500"
              :class="side === row.id
                ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40'
                : 'border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800 hover:border-amber-300'"
              @click="choose(row.id)"
            >
              <span
                v-if="side === row.id"
                class="i-mdi:check-circle absolute right-1.5 top-1.5 h-4 w-4 text-amber-500"
                aria-hidden="true"
              />
              <span
                class="h-9 w-9 flex items-center justify-center rounded-full"
                :class="side === row.id ? 'bg-emerald-800 text-amber-200' : 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200'"
              >
                <span :class="row.icon" class="h-6 w-6" aria-hidden="true" />
              </span>
              <span class="text-sm font-bold leading-tight">
                {{ rowLabel(row.id) }}
              </span>
              <span class="text-lg font-bold leading-none tabular-nums">
                {{ n(row.id === 'chips' ? casino.chips : casino.owned(row.id)) }}
              </span>
              <span class="text-[11px] text-gray-600 leading-tight dark:text-gray-300">{{ rateText(row.id) }}</span>
              <span
                v-if="trend(row.id)"
                class="text-[11px] font-semibold"
                :class="trend(row.id) === 'up' ? 'text-emerald-600 dark:text-emerald-400' : trend(row.id) === 'down' ? 'text-red-600 dark:text-red-400' : 'text-gray-500'"
              >
                {{ trend(row.id) === 'up' ? '▲' : trend(row.id) === 'down' ? '▼' : '—' }}
                {{ t(`components.casino.Exchange.trend.${trend(row.id)}`) }}
              </span>
            </button>
          </div>
        </section>

        <!-- 2. Combien -->
        <section class="border border-gray-200 rounded-2xl bg-white/70 p-3 dark:border-gray-700 dark:bg-gray-800/60">
          <h3 class="step-title">
            <span class="step-n">2</span>{{ t('components.casino.Exchange.step2') }}
          </h3>
          <UiQuantityPicker v-model="qty" :max="maxQty" input-id="casino-qty" />
          <div class="mt-2 flex gap-2">
            <UiButton size="sm" variant="tonal" class="flex-1" :disabled="maxQty < 1" @click="presets(0.25)">
              25 %
            </UiButton>
            <UiButton size="sm" variant="tonal" class="flex-1" :disabled="maxQty < 1" @click="presets(0.5)">
              50 %
            </UiButton>
          </div>
          <p v-if="isOut" class="mt-2 text-xs text-gray-600 dark:text-gray-300">
            {{ t('components.casino.Exchange.cap', { left: casino.dollarCapLeft, max: CHIPS_TO_DOLLARS_CAP }) }}
          </p>
          <div v-if="isOut" class="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" aria-hidden="true">
            <div class="h-full bg-amber-500" :style="{ width: `${100 * casino.dollarCapLeft / CHIPS_TO_DOLLARS_CAP}%` }" />
          </div>
        </section>

        <!-- 3. Ce que je reçois -->
        <section class="border border-gray-200 rounded-2xl bg-white/70 p-3 dark:border-gray-700 dark:bg-gray-800/60">
          <h3 class="step-title">
            <span class="step-n">3</span>{{ t('components.casino.Exchange.step3') }}
          </h3>
          <dl class="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-sm">
            <dt class="text-gray-600 dark:text-gray-300">
              {{ t(isOut ? 'components.casino.Exchange.valueOut' : 'components.casino.Exchange.valueIn') }}
            </dt>
            <dd class="text-right tabular-nums">
              {{ n(preview.gross) }} {{ t(isOut ? 'components.casino.Exchange.dollars' : 'components.casino.Exchange.chipsUnit') }}
            </dd>
            <dt class="text-gray-600 dark:text-gray-300">
              {{ t(isOut ? 'components.casino.Exchange.feeOut' : 'components.casino.Exchange.feeIn', { pct: Math.round((isOut ? 1 - RATE_OUT : FEE_BUY) * 100) }) }}
            </dt>
            <dd class="text-right text-red-600 tabular-nums dark:text-red-400">
              −{{ n(preview.fee) }}
            </dd>
          </dl>
          <div class="mt-2 flex items-center justify-between rounded-xl bg-emerald-900 px-3 py-2 text-amber-100">
            <span class="text-sm">{{ t('components.casino.Exchange.youGet') }}</span>
            <span class="text-xl font-bold tabular-nums">
              {{ n(preview.net) }}
              <span class="text-sm font-normal">{{ t(isOut ? 'components.casino.Exchange.dollars' : 'components.casino.Exchange.chipsUnit') }}</span>
            </span>
          </div>
        </section>
      </div>

      <!-- Ce que j'ai -->
      <aside class="h-fit border border-gray-200 rounded-2xl bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
        <h3 class="mb-2 text-sm font-bold">
          {{ t('components.casino.Exchange.wallet') }}
        </h3>
        <ul class="flex flex-col gap-1 text-sm">
          <li v-for="c in (['shlagidiamond', 'shlagpur', 'shlagidolar'] as const)" :key="c" class="flex justify-between gap-2">
            <span>{{ rowLabel(c) }}</span>
            <span class="font-semibold tabular-nums">{{ n(casino.owned(c)) }}</span>
          </li>
          <li class="flex justify-between gap-2">
            <span>{{ rowLabel('chips') }}</span>
            <span class="font-semibold tabular-nums">{{ n(casino.chips) }}</span>
          </li>
        </ul>
        <p class="mt-2 border-t border-gray-200 pt-2 text-xs text-gray-600 dark:border-gray-700 dark:text-gray-300">
          {{ t('components.casino.Exchange.worth', { v: n(totalDollars) }) }}
        </p>
        <UiButton
          size="sm"
          variant="tonal"
          class="mt-3 w-full"
          :disabled="surplusChips <= 0"
          @click="exchangeSurplus"
        >
          {{ t('components.casino.Exchange.all', { n: n(surplusChips) }) }}
        </UiButton>
        <UiButton size="sm" variant="outline" class="mt-2 w-full" @click="emit('goBoxes')">
          {{ t('components.casino.Exchange.toBoxes') }}
        </UiButton>
      </aside>
    </div>

    <!-- Bouton flottant : toujours en bas du panneau, gris tant qu'il n'y a rien à échanger -->
    <div class="dock sticky bottom-0 z-10 px-1 pb-1 pt-2 -mx-1" md="-mx-2 px-2">
      <button
        type="button"
        class="swap min-h-14 w-full flex flex-col items-center justify-center rounded-2xl px-4 py-1.5 text-center font-bold shadow-lg transition focus-visible:outline-2 focus-visible:outline-amber-300"
        :class="canDo ? 'swap-on' : 'swap-off'"
        :aria-disabled="!canDo"
        data-testid="casino-swap"
        @click="confirm"
      >
        <span class="text-base leading-tight">{{ t('components.casino.Exchange.confirm') }}</span>
        <span class="text-xs font-semibold leading-tight tabular-nums">{{ canDo ? confirmDetail : emptyReason }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.dock {
  background: linear-gradient(to top, var(--sc-panel-bg, rgb(255 255 255 / 0.95)) 65%, transparent);
}
:global(.dark) .dock {
  background: linear-gradient(to top, rgb(17 24 39 / 0.95) 65%, transparent);
}
.swap-on {
  background: #1b5e40;
  color: #fde68a;
  border: 2px solid #e8b23a;
  cursor: pointer;
}
.swap-on:hover {
  background: #217550;
}
.swap-off {
  background: rgb(156 163 175 / 0.35);
  color: rgb(107 114 128);
  border: 2px dashed rgb(156 163 175 / 0.7);
  cursor: not-allowed;
  box-shadow: none;
}
@media (prefers-reduced-motion: no-preference) {
  .swap-on {
    animation: swap-pop 0.35s ease-out;
  }
}
@keyframes swap-pop {
  0% {
    transform: scale(0.97);
  }
  60% {
    transform: scale(1.025);
  }
  100% {
    transform: scale(1);
  }
}
.step-title {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.5rem;
  font-size: 0.875rem;
  font-weight: 700;
}
.step-n {
  display: inline-flex;
  width: 1.5rem;
  height: 1.5rem;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  background: #1b5e40;
  color: #e8b23a;
  font-size: 0.8rem;
}
</style>
