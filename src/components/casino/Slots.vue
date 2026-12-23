<script setup lang="ts">
import type { SlotSymbol } from '~/utils/casino/slots'
import { animateTo, wait } from '~/utils/casino/anim'
import {
  SLOT_MAX_STAKE,
  SLOT_MIN_STAKE,
  SLOT_REFUND,
  SLOT_SYMBOLS,
  SLOT_TRIPLE,
  SLOT_WEIGHTS,
  slotRtp,
} from '~/utils/casino/slots'
import { isMotionReduced } from '~/utils/motion'

/**
 * « Shlag-O-Matic » : trois rouleaux, une ligne, mises de 5 à 250 jetons.
 * Le résultat est tiré par le store avant l'animation ; chaque rouleau garde sa
 * bande jusqu'au prochain tirage et s'arrête exactement sur son symbole final :
 * aucun échange de contenu en fin de tour (c'était la cause du clignotement).
 */
const emit = defineEmits<{ (e: 'result', payload: { bet: number, payout: number }): void, (e: 'goCounter'): void }>()
const casino = useCasinoStore()
const { t } = useI18n()
const sfx = usePcSfx()

/** Grand écran : machine agrandie. Mesuré une fois, les rouleaux s'animent en pixels. */
const big = typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px) and (min-height: 800px)').matches
const CELL = big ? 96 : 72
const STAKES = [5, 10, 25, 50, 100, 250]
const stake = ref(10)
const spinning = ref(false)
const stopped = ref([true, true, true])
const result = ref<{ bet: number, payout: number } | null>(null)
const held = ref(0)
const strips = ref<HTMLElement[]>([])
const leverBall = ref<HTMLElement | null>(null)
const leverRod = ref<HTMLElement | null>(null)
const lights = ref(0)

const shown = computed(() => casino.chips - held.value)
const canSpin = computed(() => !spinning.value && stake.value >= SLOT_MIN_STAKE && shown.value >= stake.value)
const tier = computed<'none' | 'refund' | 'win' | 'jackpot'>(() => {
  const r = result.value
  if (!r || spinning.value || r.payout <= 0)
    return 'none'
  if (r.payout >= r.bet * 100)
    return 'jackpot'
  return r.payout > r.bet
    ? 'win'
    : 'refund'
})

/** Chaque rouleau : sa bande (le symbole affiché est toujours le dernier). */
const bands = ref<SlotSymbol[][]>([
  ['seven'],
  ['diamond'],
  ['seven'],
])
function restOffset(i: number) {
  return -(bands.value[i].length - 1) * CELL
}
function place(i: number, y: number) {
  const el = strips.value[i]
  if (el)
    el.style.transform = `translateY(${y}px)`
}
onMounted(() => bands.value.forEach((_, i) => place(i, restOffset(i))))

let ticker: ReturnType<typeof setInterval> | undefined
let blinker: ReturnType<typeof setInterval> | undefined
onBeforeUnmount(() => {
  clearInterval(ticker)
  clearInterval(blinker)
})
function startLights() {
  clearInterval(blinker)
  if (isMotionReduced())
    return
  blinker = setInterval(() => lights.value++, 140)
}

function setStake(v: number) {
  stake.value = Math.min(v, SLOT_MAX_STAKE)
  sfx.play('bjChip')
}

/** Fait tourner le rouleau `i` jusqu'à `final`, puis le pose sans à-coup. */
async function runReel(i: number, final: SlotSymbol, duration: number) {
  const current = bands.value[i][bands.value[i].length - 1]
  const band: SlotSymbol[] = [current]
  for (let k = 0; k < 14 + i * 4; k++)
    band.push(SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)])
  band.push(final)
  bands.value[i] = band
  await nextTick()
  place(i, 0)
  const el = strips.value[i]
  const end = restOffset(i)
  if (el && typeof el.animate === 'function' && !isMotionReduced()) {
    const anim = el.animate(
      [
        { transform: 'translateY(0)' },
        { transform: `translateY(${end}px)` },
      ],
      { duration, easing: 'cubic-bezier(.25,.6,.3,1.04)', fill: 'forwards' },
    )
    await new Promise<void>((resolve) => {
      anim.onfinish = () => resolve()
      anim.oncancel = () => resolve()
    })
    place(i, end)
    anim.cancel()
  }
  else {
    place(i, end)
  }
  stopped.value[i] = true
  sfx.play('slotStop')
}

async function spin() {
  if (!canSpin.value)
    return
  const res = casino.playSlots(stake.value)
  if (!res)
    return
  spinning.value = true
  result.value = null
  held.value = res.payout
  stopped.value = [false, false, false]
  sfx.play('slotLever')
  startLights()
  void animateTo(leverBall.value, [
    { transform: 'translateY(0)' },
    { transform: 'translateY(2.6rem)', offset: 0.3 },
    { transform: 'translateY(2.6rem)', offset: 0.4 },
    { transform: 'translateY(0)' },
  ], { duration: 620, easing: 'ease-in-out' })
  void animateTo(leverRod.value, [
    { transform: 'scaleY(1)' },
    { transform: 'scaleY(0.2)', offset: 0.3 },
    { transform: 'scaleY(0.2)', offset: 0.4 },
    { transform: 'scaleY(1)' },
  ], { duration: 620, easing: 'ease-in-out' })
  await wait(220)
  if (!isMotionReduced()) {
    clearInterval(ticker)
    ticker = setInterval(() => sfx.play('slotTick'), 85)
  }
  const durations = [1200, 1700, 2300]
  await Promise.all(res.reels.map((sym, i) => runReel(i, sym, durations[i])))
  clearInterval(ticker)
  held.value = 0
  result.value = { bet: res.stake, payout: res.payout }
  spinning.value = false
  const bigWin = res.payout >= res.stake * 100
  sfx.play(bigWin
    ? 'slotJackpot'
    : res.payout > res.stake
      ? 'slotWin'
      : res.payout > 0
        ? 'bjPush'
        : 'slotLose')
  if (res.payout > 0)
    setTimeout(clearInterval, bigWin ? 3200 : 1600, blinker)
  else
    clearInterval(blinker)
  emit('result', { bet: res.stake, payout: res.payout })
}

const rtp = computed(() => (slotRtp() * 100).toFixed(1))
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] gap-3" lg="grid-cols-[minmax(0,1fr)_18rem]">
    <!-- La machine : affichage, rouleaux, mise, dans l'ordre où l'on s'en sert -->
    <div class="cabinet mx-auto w-full flex flex-col items-center justify-center gap-3 rounded-3xl p-3" :class="big ? 'max-w-lg' : 'max-w-sm'">
      <div class="marquee w-full flex items-center justify-between gap-1 rounded-xl px-3 py-2">
        <span
          v-for="b in 5"
          :key="`l${b}`"
          class="bulb"
          :class="(tier !== 'none' || spinning) && (b + lights) % 2 === 0 ? 'bulb-on' : ''"
          aria-hidden="true"
        />
        <span class="mx-1 whitespace-nowrap text-center text-sm text-amber-200 font-extrabold tracking-[0.15em]" aria-hidden="true">SHLAG-O-MATIC</span>
        <span
          v-for="b in 5"
          :key="`r${b}`"
          class="bulb"
          :class="(tier !== 'none' || spinning) && (b + lights) % 2 === 1 ? 'bulb-on' : ''"
          aria-hidden="true"
        />
      </div>

      <div class="w-full flex items-center gap-2">
        <div class="window flex flex-1 justify-center gap-1.5 rounded-2xl p-2" :class="{ 'window-win': tier === 'win' || tier === 'jackpot' }">
          <div
            v-for="(band, i) in bands"
            :key="i"
            class="reel relative overflow-hidden rounded-lg"
            :style="{ height: `${CELL}px`, width: `${CELL}px` }"
          >
            <div :ref="(el) => { if (el) strips[i] = el as HTMLElement }" class="strip" :class="{ 'strip-blur': spinning && !stopped[i] }">
              <div v-for="(sym, k) in band" :key="k" class="p-2" :style="{ height: `${CELL}px`, width: `${CELL}px` }">
                <CasinoSlotSymbol :symbol="sym" />
              </div>
            </div>
            <div class="reel-shade pointer-events-none absolute inset-0" aria-hidden="true" />
          </div>
          <div class="payline pointer-events-none" aria-hidden="true" />
        </div>
        <button
          type="button"
          class="lever-btn h-28 w-14 flex shrink-0 flex-col items-center justify-end"
          :class="{ 'lever-ready': canSpin }"
          :disabled="!canSpin"
          :aria-label="t('components.casino.Slots.leverLabel', { n: stake })"
          @click="spin"
        >
          <span class="lever-slot" aria-hidden="true" />
          <span ref="leverRod" class="lever-rod" aria-hidden="true" />
          <span ref="leverBall" class="lever-ball" aria-hidden="true" />
          <span class="lever-base" aria-hidden="true" />
        </button>
      </div>

      <div
        class="lcd min-h-12 w-full flex items-center justify-center rounded-lg px-3 py-1 text-center text-sm tracking-wide font-mono"
        :class="tier === 'jackpot' ? 'lcd-jackpot' : ''"
        role="status"
        aria-live="polite"
      >
        <template v-if="spinning">
          {{ t('components.casino.Slots.spinning') }}
        </template>
        <template v-else-if="tier === 'jackpot'">
          {{ t('components.casino.Slots.jackpot', { n: result?.payout }) }}
        </template>
        <template v-else-if="result">
          {{ result.payout > 0 ? t('components.casino.Slots.won', { n: result.payout }) : t('components.casino.Slots.lost') }}
        </template>
        <template v-else>
          {{ t('components.casino.Slots.pullHint', { n: stake }) }}
        </template>
      </div>
      <!-- La mise, sur la machine -->
      <div class="w-full" role="group" :aria-label="t('components.casino.Slots.stake')">
        <p class="mb-1 flex justify-between gap-2 text-xs text-amber-200 font-semibold">
          <span>{{ t('components.casino.Slots.stake') }}</span>
          <span class="tabular-nums">{{ t('components.casino.Slots.balance', { n: shown }) }}</span>
        </p>
        <div class="grid grid-cols-6 gap-1.5">
          <button
            v-for="v in STAKES"
            :key="v"
            type="button"
            class="stake-btn"
            :class="{ on: stake === v }"
            :aria-pressed="stake === v"
            :disabled="spinning"
            @click="setStake(v)"
          >
            {{ v }}
          </button>
        </div>
        <UiButton v-if="shown < stake && !spinning" size="sm" variant="plain" class="mt-2 w-full" @click="emit('goCounter')">
          {{ t('components.casino.Slots.noChips') }}
        </UiButton>
      </div>
    </div>

    <div class="flex flex-col gap-2" lg="justify-center">
      <!-- Table des gains -->
      <div>
        <p class="mb-1 text-sm font-semibold">
          {{ t('components.casino.Slots.paytable') }}
        </p>
        <ul class="grid grid-cols-2 gap-1.5 lg:grid-cols-1 sm:grid-cols-3">
          <li
            v-for="s in [...SLOT_SYMBOLS].reverse()"
            :key="s"
            class="flex items-center gap-1.5 border border-gray-200 rounded-xl bg-white px-2 py-1 dark:border-gray-700 dark:bg-gray-800"
          >
            <span class="h-7 flex shrink-0 gap-0.5">
              <span v-for="k in 3" :key="k" class="h-7 w-5"><CasinoSlotSymbol :symbol="s" /></span>
            </span>
            <span class="ml-auto text-right leading-tight">
              <span class="block text-sm font-bold tabular-nums">×{{ SLOT_TRIPLE[s] }}</span>
              <span class="block text-[10px] text-gray-500 tabular-nums">{{ SLOT_WEIGHTS[s] }} %</span>
            </span>
          </li>
          <li class="flex items-center gap-1.5 border border-gray-200 rounded-xl bg-white px-2 py-1 text-xs dark:border-gray-700 dark:bg-gray-800">
            <span class="h-6 flex gap-0.5">
              <span v-for="s in SLOT_REFUND" :key="s" class="h-6 w-5"><CasinoSlotSymbol :symbol="s" /></span>
            </span>
            <span class="ml-auto text-right font-semibold leading-tight">×2 · {{ t('components.casino.Slots.refund') }}</span>
          </li>
        </ul>
      </div>
      <details class="text-xs text-gray-600 dark:text-gray-300">
        <summary class="min-h-11 flex cursor-pointer items-center">
          {{ t('components.casino.Slots.oddsTitle') }}
        </summary>
        <p>{{ t('components.casino.Slots.odds', { rtp, min: SLOT_MIN_STAKE, max: SLOT_MAX_STAKE }) }}</p>
      </details>
    </div>
  </div>
</template>

<style scoped>
.cabinet {
  position: relative;
  background:
    linear-gradient(180deg, rgb(255 255 255 / 0.1), transparent 22%),
    linear-gradient(90deg, rgb(0 0 0 / 0.14), transparent 12%, transparent 88%, rgb(0 0 0 / 0.14)), #8f1d3f;
  border: 4px solid #e8b23a;
  box-shadow:
    inset 0 0 0 2px #5e1029,
    inset 0 0 0 4px rgb(232 178 58 / 0.35);
}
.marquee {
  background: linear-gradient(#6d1431, #5e1029);
  border: 1px solid rgb(232 178 58 / 0.5);
}
.bulb {
  width: 0.6rem;
  height: 0.6rem;
  flex-shrink: 0;
  border-radius: 9999px;
  background: #7a2a43;
  box-shadow: 0 0 0 2px #4a0d20;
  transition:
    background 0.1s,
    box-shadow 0.1s;
}
.bulb-on {
  background: #ffd34d;
  box-shadow:
    0 0 0 2px #4a0d20,
    0 0 8px 1px rgb(255 211 77 / 0.7);
}
.window {
  position: relative;
  background: #2a0a17;
  border: 3px solid #e8b23a;
  box-shadow:
    inset 0 3px 8px rgb(0 0 0 / 0.6),
    0 0 0 2px #5e1029;
}
.window::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  border-radius: inherit;
  background: linear-gradient(
    115deg,
    transparent 38%,
    rgb(255 255 255 / 0.09) 38%,
    rgb(255 255 255 / 0.09) 52%,
    transparent 52%
  );
}
.window-win {
  border-color: #fff3b0;
}
.reel {
  background: #fdf6e3;
}
.reel-shade {
  background: linear-gradient(#00000033, #0000 30%, #0000 70%, #00000033);
}
.strip-blur {
  filter: blur(1.4px);
}
.payline {
  position: absolute;
  left: 0;
  right: 0;
  top: 50%;
  height: 2px;
  background: #e5334a;
  opacity: 0.55;
}
/* La manivelle est le bouton de jeu : une vraie zone de 56 × 112 px à presser. */
.lever-btn {
  position: relative;
  cursor: pointer;
  border-radius: 0.75rem;
  background: rgb(0 0 0 / 0.18);
  border: 2px solid rgb(232 178 58 / 0.55);
  padding-bottom: 0.25rem;
}
.lever-btn:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}
.lever-btn:focus-visible {
  outline: 3px solid #ffd34d;
  outline-offset: 2px;
}
.lever-slot {
  position: absolute;
  top: 0.4rem;
  bottom: 1.4rem;
  width: 0.9rem;
  border-radius: 9999px;
  background: #2a0a17;
  box-shadow: inset 0 1px 3px #000;
}
.lever-ball {
  position: absolute;
  top: 0.35rem;
  width: 1.9rem;
  height: 1.9rem;
  border-radius: 9999px;
  background: radial-gradient(circle at 35% 30%, #ff7a8c 0 18%, #e5334a 19% 100%);
  border: 2px solid #8f1d3f;
}
.lever-rod {
  position: absolute;
  top: 1.9rem;
  bottom: 1.7rem;
  width: 0.5rem;
  border-radius: 0.25rem;
  background: linear-gradient(90deg, #f1f3f6, #b6bcc6);
  transform-origin: 50% 100%;
}
.lever-base {
  position: relative;
  width: 2rem;
  height: 0.9rem;
  border-radius: 0.45rem;
  background: linear-gradient(#f3c75a, #c8932a);
  border: 1px solid #8a5f10;
}
.lever-ready:hover .lever-ball {
  background: radial-gradient(circle at 35% 30%, #ff9aa8 0 18%, #f0445b 19% 100%);
}
@media (prefers-reduced-motion: no-preference) {
  .lever-ready .lever-ball {
    animation: lever-halo 1.8s ease-in-out infinite;
  }
  .lever-ready .lever-rod {
    animation: lever-nudge 1.8s ease-in-out infinite;
  }
}
@keyframes lever-halo {
  0%,
  100% {
    box-shadow: 0 0 0 0 rgb(255 211 77 / 0.7);
  }
  50% {
    box-shadow: 0 0 0 8px rgb(255 211 77 / 0);
  }
}
@keyframes lever-nudge {
  0%,
  100% {
    transform: scaleY(1);
  }
  50% {
    transform: scaleY(0.94);
  }
}
.stake-btn {
  min-height: 2.75rem;
  border: 2px solid rgb(232 178 58 / 0.55);
  border-radius: 0.75rem;
  background: rgb(0 0 0 / 0.25);
  color: #fff;
  font-size: 0.9rem;
  font-weight: 800;
}
.stake-btn.on {
  border-color: #fff3b0;
  background: #e8b23a;
  color: #3a1500;
}
.stake-btn:focus-visible {
  outline: 3px solid #ffd34d;
  outline-offset: 2px;
}
.stake-btn:disabled {
  opacity: 0.6;
}
.lcd {
  background: #0c1a12;
  color: #5eea8a;
  box-shadow:
    inset 0 2px 6px rgb(0 0 0 / 0.6),
    0 0 0 2px #5e1029;
}
.lcd-jackpot {
  background: #ffd34d;
  color: #5e1029;
  font-weight: 800;
}
</style>
