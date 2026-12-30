<script setup lang="ts">
import type { BetKey, Bets, Pocket } from '~/utils/casino/roulette'
import { animateTo } from '~/utils/casino/anim'
import {
  betMultiplier,
  pocketColor,
  ROULETTE_CHIPS,
  ROULETTE_MAX_ROUND,
  totalBet,
  WHEEL_ORDER,
} from '~/utils/casino/roulette'
import { isMotionReduced } from '~/utils/motion'

/** Roulette américaine : vraie roue SVG qui tourne, table de paris multiples. */
const emit = defineEmits<{ (e: 'result', payload: { bet: number, payout: number }): void, (e: 'goCounter'): void }>()
const casino = useCasinoStore()
const sfx = usePcSfx()
const { t } = useI18n()
const { fmt } = useNumberFormat()

const STEP = 360 / WHEEL_ORDER.length
const bets = ref<Bets>({})
const history = ref<BetKey[]>([])
const placed = ref<number[]>([])
const chip = ref<number>(5)
const lastBets = ref<Bets>({})
const spinning = ref(false)
const lastPocket = ref<Pocket | null>(null)
const lastPayout = ref<{ bet: number, payout: number } | null>(null)
/** Jetons masqués du solde pendant le tour : le gain n'apparaît qu'à l'arrêt de la bille. */
const held = ref(0)

const wheel = ref<SVGGElement | null>(null)
const ball = ref<SVGGElement | null>(null)
const ballDot = ref<SVGCircleElement | null>(null)
let wheelRot = 0

const bet = computed(() => totalBet(bets.value))
const shown = computed(() => casino.chips - held.value)
const room = computed(() => ROULETTE_MAX_ROUND - bet.value)

function place(key: BetKey) {
  if (spinning.value)
    return
  const add = Math.min(chip.value, room.value, shown.value - bet.value)
  if (add <= 0) {
    sfx.play('czDeny')
    return
  }
  sfx.play('bjChip')
  bets.value[key] = (bets.value[key] ?? 0) + add
  history.value.push(key)
  // on mémorise le montant réellement posé pour pouvoir l'annuler
  placed.value.push(add)
}
function undo() {
  const key = history.value.pop()
  const amount = placed.value.pop()
  if (!key || !amount)
    return
  sfx.play('czStep')
  const left = (bets.value[key] ?? 0) - amount
  if (left > 0)
    bets.value[key] = left
  else
    delete bets.value[key]
}

function clear() {
  if (history.value.length)
    sfx.play('rouSweep')
  bets.value = {}
  history.value = []
  placed.value = []
}

function again() {
  if (spinning.value)
    return
  let total = 0
  const next: Bets = {}
  for (const [k, v] of Object.entries(lastBets.value) as [BetKey, number][]) {
    if (total + v > Math.min(ROULETTE_MAX_ROUND, shown.value))
      break
    next[k] = v
    total += v
  }
  sfx.play('bjChip')
  bets.value = next
  history.value = Object.keys(next) as BetKey[]
  placed.value = Object.values(next) as number[]
}

async function spin() {
  if (spinning.value || bet.value < 1)
    return
  const played = { ...bets.value }
  const res = casino.playRoulette(played)
  if (!res)
    return
  spinning.value = true
  sfx.play('rouSpin')
  const clacks = startBallClacks()
  lastPocket.value = null
  lastPayout.value = null
  // le solde affiché reste celui d'avant le tour moins la mise
  held.value = res.payout
  lastBets.value = played
  clear()

  const idx = WHEEL_ORDER.indexOf(res.pocket)
  const from = wheelRot
  const delta = ((((-idx * STEP) - from) % 360) + 360) % 360
  const to = from + 1080 + delta
  wheelRot = to
  await Promise.all([
    animateTo(wheel.value, [
      { transform: `rotate(${from}deg)` },
      { transform: `rotate(${to}deg)` },
    ], {
      duration: 5400,
      easing: 'cubic-bezier(.12,.6,.1,1)',
    }),
    animateTo(ball.value, [
      { transform: 'rotate(0deg)' },
      { transform: 'rotate(-2160deg)' },
    ], {
      duration: 5400,
      easing: 'cubic-bezier(.2,.55,.25,1)',
    }),
    animateTo(ballDot.value, [
      { transform: 'translateY(0)' },
      { transform: 'translateY(0)', offset: 0.6 },
      { transform: 'translateY(14px)' },
    ], {
      duration: 5400,
      easing: 'ease-in',
    }),
  ])
  clacks()
  sfx.play('rouDrop')
  wheel.value?.setAttribute('style', `transform: rotate(${to}deg); transform-origin: 0 0`)
  held.value = 0
  lastPocket.value = res.pocket
  lastPayout.value = { bet: res.bet, payout: res.payout }
  spinning.value = false
  window.setTimeout(() => sfx.play(res.payout > res.bet
    ? 'slotWin'
    : res.payout > 0
      ? 'bjPush'
      : 'slotLose'), 450)
  emit('result', { bet: res.bet, payout: res.payout })
}

/** Cliquetis de la bille : de plus en plus espacés, comme la bille qui ralentit. Renvoie l'arrêt. */
function startBallClacks() {
  if (isMotionReduced())
    return () => {}
  let stopped = false
  let timer = 0
  const t0 = Date.now()
  const loop = () => {
    if (stopped)
      return
    const k = Math.min(1, (Date.now() - t0) / 5000)
    sfx.play('rouBall')
    timer = window.setTimeout(loop, 55 + k * k * 380)
  }
  timer = window.setTimeout(loop, 250)
  return () => {
    stopped = true
    clearTimeout(timer)
  }
}

const COLORS = { green: '#15803d', red: '#b91c1c', black: '#1f2937' } as const
function wedge(i: number) {
  const a0 = (i - 0.5) * STEP * Math.PI / 180
  const a1 = (i + 0.5) * STEP * Math.PI / 180
  const r0 = 58
  const r1 = 90
  const p = (r: number, a: number) => `${(r * Math.sin(a)).toFixed(2)},${(-r * Math.cos(a)).toFixed(2)}`
  return `M${p(r0, a0)} L${p(r1, a0)} A${r1},${r1} 0 0 1 ${p(r1, a1)} L${p(r0, a1)} A${r0},${r0} 0 0 0 ${p(r0, a0)} Z`
}

const NUMBERS = Array.from({ length: 36 }, (_, i) => String(i + 1))
const OUTSIDE: { key: BetKey, label: string, cls?: string }[] = [
  { key: 'low', label: '1-18' },
  { key: 'even', label: 'pair' },
  { key: 'red', label: '', cls: 'bg-red-700' },
  { key: 'black', label: '', cls: 'bg-gray-900' },
  { key: 'odd', label: 'impair' },
  { key: 'high', label: '19-36' },
]
function stakeOn(key: BetKey) {
  return bets.value[key] ?? 0
}
function numCls(n: string) {
  return pocketColor(n as Pocket) === 'red'
    ? 'bg-red-700'
    : 'bg-gray-900'
}
</script>

<template>
  <div class="roulette grid grid-cols-[minmax(0,1fr)] gap-3 [@container(min-width:860px)]:grid-cols-[18rem_1fr]">
    <!-- La roue -->
    <div class="head grid grid-cols-[5.5rem_1fr] min-w-0 items-center gap-x-3 gap-y-1 rounded-2xl bg-emerald-900 p-2 text-amber-100 [@container(min-width:860px)]:flex [@container(min-width:860px)]:flex-col [@container(min-width:860px)]:gap-2 [@container(min-width:860px)]:p-3">
      <svg viewBox="-100 -100 200 200" class="wheel row-span-2 w-22 [@container(min-width:860px)]:max-w-72 [@container(min-width:860px)]:w-full" role="img" :aria-label="t('components.casino.Roulette.wheelAria')">
        <circle r="98" fill="#3a2a1a" />
        <circle r="94" fill="#7f1d1d" />
        <g ref="wheel" style="transform-origin: 0 0">
          <path
            v-for="(p, i) in WHEEL_ORDER"
            :key="p"
            :d="wedge(i)"
            :fill="COLORS[pocketColor(p)]"
            stroke="#e8b23a"
            stroke-width="0.5"
          />
          <text
            v-for="(p, i) in WHEEL_ORDER"
            :key="`t${p}`"
            :transform="`rotate(${i * STEP}) translate(0 -77)`"
            text-anchor="middle"
            dominant-baseline="middle"
            fill="#fff"
            style="font-size: 6.5px; font-weight: 700"
          >
            {{ p }}
          </text>
          <circle r="56" fill="#3a2a1a" />
          <circle r="50" fill="#1b5e40" stroke="#e8b23a" stroke-width="1" />
          <circle r="8" fill="#e8b23a" />
        </g>
        <!-- repère fixe -->
        <path d="M0,-98 L-4,-104 L4,-104 Z" fill="#e8b23a" />
        <g ref="ball" style="transform-origin: 0 0">
          <circle ref="ballDot" cx="0" cy="-84" r="3" fill="#f8fafc" stroke="#9ca3af" stroke-width="0.5" />
        </g>
      </svg>
      <div class="min-h-10 w-full text-left [@container(min-width:860px)]:min-h-14 [@container(min-width:860px)]:text-center" role="status" aria-live="polite">
        <template v-if="spinning">
          <p class="text-sm">
            {{ t('components.casino.Roulette.spinning') }}
          </p>
        </template>
        <template v-else-if="lastPocket && lastPayout">
          <p class="text-base font-bold [@container(min-width:860px)]:text-lg">
            {{ t('components.casino.Roulette.landed', { n: lastPocket }) }}
            <span class="ml-1 inline-block rounded px-2 text-white" :style="{ background: COLORS[pocketColor(lastPocket)] }">{{ lastPocket }}</span>
          </p>
          <p class="text-sm">
            {{ lastPayout.payout > 0
              ? t('components.casino.Roulette.won', { n: lastPayout.payout, net: lastPayout.payout - lastPayout.bet })
              : t('components.casino.Roulette.lost', { n: lastPayout.bet }) }}
          </p>
        </template>
        <p v-else class="text-sm">
          {{ t('components.casino.Roulette.place') }}
        </p>
      </div>
      <p class="self-start text-xs opacity-80 [@container(min-width:860px)]:self-auto">
        {{ t('components.casino.Roulette.balance', { n: fmt(shown) }) }}
      </p>
    </div>

    <!-- Le tapis -->
    <div class="min-w-0 flex flex-col gap-2">
      <div class="overflow-x-auto rounded-2xl bg-emerald-800 p-2">
        <div class="flex flex-col gap-1 text-white [@container(min-width:860px)]:min-w-[34rem]">
          <div class="numbers flex gap-1">
            <div class="zeros flex flex-col gap-1">
              <button
                type="button"
                class="cell flex-1 bg-emerald-700 [@container(min-width:860px)]:w-11 [@container(min-width:860px)]:flex-none"
                :class="{ 'cell-on': stakeOn('n0') }"
                :aria-label="t('components.casino.Roulette.betOn', { v: '0' })"
                @click="place('n0')"
              >
                0
                <i v-if="stakeOn('n0')" class="stake">{{ stakeOn('n0') }}</i>
              </button>
              <button
                type="button"
                class="cell flex-1 bg-emerald-700 [@container(min-width:860px)]:w-11 [@container(min-width:860px)]:flex-none"
                :class="{ 'cell-on': stakeOn('n00') }"
                :aria-label="t('components.casino.Roulette.betOn', { v: '00' })"
                @click="place('n00')"
              >
                00
                <i v-if="stakeOn('n00')" class="stake">{{ stakeOn('n00') }}</i>
              </button>
            </div>
            <div class="nums grid min-w-0 flex-1 gap-1">
              <button
                v-for="(num, ni) in NUMBERS"
                :key="num"
                type="button"
                class="num cell"
                :class="[numCls(num), { 'cell-on': stakeOn(`n${num}`) }]"
                :style="{ '--col': Math.floor(ni / 3) + 1, '--row': 3 - (ni % 3) }"
                :aria-label="t('components.casino.Roulette.betOn', { v: num })"
                @click="place(`n${num}`)"
              >
                {{ num }}
                <i v-if="stakeOn(`n${num}`)" class="stake">{{ stakeOn(`n${num}`) }}</i>
              </button>
            </div>
          </div>
          <div class="flex gap-1">
            <button
              v-for="(d, di) in (['d1', 'd2', 'd3'] as BetKey[])"
              :key="d"
              type="button"
              class="cell flex-1 bg-emerald-700"
              :class="{ 'cell-on': stakeOn(d) }"
              :aria-label="t('components.casino.Roulette.betOn', { v: t(`components.casino.Roulette.dozen${di + 1}`) })"
              @click="place(d)"
            >
              {{ t(`components.casino.Roulette.dozen${di + 1}`) }} <small>×3</small>
              <i v-if="stakeOn(d)" class="stake">{{ stakeOn(d) }}</i>
            </button>
          </div>
          <div class="flex gap-1">
            <button
              v-for="o in OUTSIDE"
              :key="o.key"
              type="button"
              class="cell flex-1"
              :class="[o.cls ?? 'bg-emerald-700', { 'cell-on': stakeOn(o.key) }]"
              :aria-label="t('components.casino.Roulette.betOn', { v: t(`components.casino.Roulette.out.${o.key}`) })"
              @click="place(o.key)"
            >
              {{ o.label || t(`components.casino.Roulette.out.${o.key}`) }} <small>×2</small>
              <i v-if="stakeOn(o.key)" class="stake">{{ stakeOn(o.key) }}</i>
            </button>
          </div>
        </div>
      </div>

      <div class="dock-r sticky bottom-0 z-10 flex flex-col gap-1.5 pb-1 pt-1.5 [@container(min-width:860px)]:static [@container(min-width:860px)]:bg-transparent [@container(min-width:860px)]:p-0">
        <!-- Jetons de mise -->
        <div class="flex flex-wrap items-center gap-2">
          <span class="sr-only text-sm font-semibold [@container(min-width:860px)]:not-sr-only">{{ t('components.casino.Roulette.chipLabel') }}</span>
          <button
            v-for="c in ROULETTE_CHIPS"
            :key="c"
            type="button"
            class="min-h-10 min-w-10 border-2 rounded-full px-2 text-sm font-bold transition [@container(min-width:860px)]:min-h-11 [@container(min-width:860px)]:min-w-11 max-sm:min-h-9 max-sm:min-w-9 focus-visible:outline-2 focus-visible:outline-amber-500"
            :class="chip === c ? 'border-amber-500 bg-emerald-800 text-amber-100' : 'border-gray-300 bg-white dark:border-gray-600 dark:bg-gray-800'"
            :aria-pressed="chip === c"
            @click="chip = c"
          >
            {{ c }}
          </button>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <UiButton type="primary" :disabled="spinning || bet < 1" @click="spin">
            {{ t('components.casino.Roulette.spin', { n: bet }) }}
          </UiButton>
          <UiButton size="sm" variant="outline" :disabled="spinning || !history.length" @click="undo">
            <span class="i-mdi:undo h-5 w-5 sm:hidden" aria-hidden="true" />
            <span class="max-sm:sr-only">{{ t('components.casino.Roulette.undo') }}</span>
          </UiButton>
          <UiButton size="sm" variant="outline" :disabled="spinning || !history.length" @click="clear">
            <span class="i-mdi:delete-outline h-5 w-5 sm:hidden" aria-hidden="true" />
            <span class="max-sm:sr-only">{{ t('components.casino.Roulette.clear') }}</span>
          </UiButton>
          <UiButton size="sm" variant="outline" :disabled="spinning || !Object.keys(lastBets).length" @click="again">
            <span class="i-mdi:repeat h-5 w-5 sm:hidden" aria-hidden="true" />
            <span class="max-sm:sr-only">{{ t('components.casino.Roulette.again') }}</span>
          </UiButton>
          <span class="ml-auto text-xs text-gray-600 dark:text-gray-300">
            {{ t('components.casino.Roulette.limit', { bet, max: ROULETTE_MAX_ROUND }) }}
          </span>
        </div>
      </div>
      <p v-if="casino.chips < 1 && !spinning" class="text-sm">
        <UiButton size="sm" variant="tonal" @click="emit('goCounter')">
          {{ t('components.casino.Roulette.noChips') }}
        </UiButton>
      </p>
      <details class="text-xs text-gray-600 dark:text-gray-300">
        <summary class="min-h-11 flex cursor-pointer items-center max-sm:min-h-7">
          {{ t('components.casino.Roulette.oddsTitle') }}
        </summary>
        <ul class="list-disc pl-5">
          <li>{{ t('components.casino.Roulette.odds1') }}</li>
          <li>{{ t('components.casino.Roulette.odds2', { m1: betMultiplier('n1'), m2: betMultiplier('d1'), m3: betMultiplier('red') }) }}</li>
          <li>{{ t('components.casino.Roulette.odds3') }}</li>
        </ul>
      </details>
    </div>
  </div>
</template>

<style scoped>
.dock-r {
  background: rgb(255 255 255 / 0.97);
  border-top: 1px solid rgb(156 163 175 / 0.4);
  margin-inline: -0.25rem;
  padding-inline: 0.25rem;
}
:global(.dark .dock-r) {
  background: rgb(17 24 39 / 0.97);
}
@container (min-width: 860px) {
  .dock-r {
    background: none;
    border-top: 0;
    margin-inline: 0;
    padding-inline: 0;
  }
}
.cell {
  position: relative;
  display: flex;
  min-height: 2.1rem;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  border: 1px solid rgb(232 178 58 / 0.55);
  border-radius: 0.375rem;
  color: #fff;
  font-size: 0.75rem;
  font-weight: 700;
}
@container (min-width: 860px) {
  .cell {
    min-height: 2.75rem;
    font-size: 0.8rem;
  }
}
/* Téléphone : 0 et 00 à gauche, 1 à 36 dans l'ordre, neuf par ligne. Panneau large : le tapis, en colonnes de trois. */
@container (max-width: 859.98px) {
  .zeros {
    width: 1.75rem;
    flex: none;
  }
}
.nums {
  grid-template-columns: repeat(9, minmax(0, 1fr));
}
@container (min-width: 860px) {
  .numbers {
    flex-direction: column;
  }
  .zeros {
    flex-direction: row;
  }
  .nums {
    grid-template-columns: repeat(12, minmax(0, 1fr));
  }
  .num {
    grid-column: var(--col);
    grid-row: var(--row);
  }
}
.cell:focus-visible {
  outline: 2px solid #e8b23a;
}
.cell-on {
  box-shadow: inset 0 0 0 2px #e8b23a;
}
.stake {
  position: absolute;
  top: -0.35rem;
  right: -0.2rem;
  min-width: 1.25rem;
  border-radius: 9999px;
  background: #e8b23a;
  color: #3a2a1a;
  padding: 0 0.25rem;
  font-size: 0.65rem;
  font-style: normal;
  line-height: 1.1rem;
  text-align: center;
}
@media (max-width: 639px) and (max-height: 800px) {
  .roulette {
    gap: 0.4rem;
  }
  .head {
    grid-template-columns: 3.6rem 1fr;
    padding: 0.3rem 0.5rem;
  }
  .wheel {
    width: 3.6rem;
  }
  .head :deep(p),
  .head p {
    font-size: 0.75rem;
    line-height: 1.15;
  }
  .head [role='status'] {
    min-height: 0;
  }
  .cell {
    min-height: 1.62rem;
  }
}
</style>
