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

const CELL = 72
const STAKES = [5, 10, 25, 50, 100, 250]
const stake = ref(10)
const spinning = ref(false)
const stopped = ref([true, true, true])
const result = ref<{ bet: number, payout: number } | null>(null)
const held = ref(0)
const strips = ref<HTMLElement[]>([])
const lever = ref<HTMLElement | null>(null)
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
  void animateTo(lever.value, [
    { transform: 'rotate(0deg)' },
    { transform: 'rotate(70deg)', offset: 0.25 },
    { transform: 'rotate(0deg)' },
  ], { duration: 520 })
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
  <div class="grid gap-3" lg="grid-cols-[23rem_1fr]">
    <!-- La machine -->
    <div class="cabinet mx-auto max-w-sm w-full flex flex-col items-center gap-3 rounded-3xl p-3">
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
          class="lever-btn h-24 w-11 flex shrink-0 flex-col items-center justify-start disabled:opacity-50"
          :disabled="!canSpin"
          :aria-label="t('components.casino.Slots.pull')"
          @click="spin"
        >
          <span ref="lever" class="lever block" style="transform-origin: 50% 100%">
            <span class="lever-ball" />
            <span class="lever-rod" />
          </span>
          <span class="lever-base" />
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
          {{ t('components.casino.Slots.insert') }}
        </template>
      </div>
    </div>

    <div class="flex flex-col gap-3">
      <div>
        <p class="mb-1 text-sm font-semibold">
          {{ t('components.casino.Slots.stake') }}
        </p>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="s in STAKES"
            :key="s"
            type="button"
            class="min-h-11 min-w-12 border-2 rounded-xl px-3 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-amber-500"
            :class="stake === s ? 'border-amber-500 bg-emerald-800 text-amber-100' : 'border-gray-300 bg-white dark:border-gray-600 dark:bg-gray-800'"
            :aria-pressed="stake === s"
            :disabled="spinning"
            @click="setStake(s)"
          >
            {{ s }}
          </button>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <UiButton type="primary" class="min-h-12 px-6 text-base" :disabled="!canSpin" @click="spin">
          {{ t('components.casino.Slots.spin', { n: stake }) }}
        </UiButton>
        <span class="text-xs text-gray-600 dark:text-gray-300">{{ t('components.casino.Slots.balance', { n: shown }) }}</span>
        <UiButton v-if="shown < stake && !spinning" size="sm" variant="tonal" @click="emit('goCounter')">
          {{ t('components.casino.Slots.noChips') }}
        </UiButton>
      </div>
      <!-- Table des gains -->
      <div>
        <p class="mb-1 text-sm font-semibold">
          {{ t('components.casino.Slots.paytable') }}
        </p>
        <ul class="grid grid-cols-2 gap-1.5" sm="grid-cols-3">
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
  background: #8f1d3f;
  border: 4px solid #e8b23a;
}
.marquee {
  background: #5e1029;
}
.bulb {
  width: 0.6rem;
  height: 0.6rem;
  flex-shrink: 0;
  border-radius: 9999px;
  background: #7a2a43;
  transition: background 0.1s;
}
.bulb-on {
  background: #ffd34d;
}
.window {
  position: relative;
  background: #2a0a17;
  border: 3px solid #e8b23a;
}
.window-win {
  border-color: #fff3b0;
}
.reel {
  background: #fdf6e3;
}
.reel-shade {
  background: linear-gradient(#0000001f, #0000 28%, #0000 72%, #0000001f);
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
.lever-btn {
  position: relative;
}
.lever {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.lever-ball {
  width: 1.5rem;
  height: 1.5rem;
  border-radius: 9999px;
  background: #e5334a;
}
.lever-rod {
  width: 0.5rem;
  height: 3.2rem;
  background: #d8dce2;
  border-radius: 0.25rem;
}
.lever-base {
  width: 1.6rem;
  height: 0.8rem;
  border-radius: 0.4rem;
  background: #e8b23a;
}
.lcd {
  background: #0c1a12;
  color: #5eea8a;
}
.lcd-jackpot {
  background: #ffd34d;
  color: #5e1029;
  font-weight: 800;
}
</style>
