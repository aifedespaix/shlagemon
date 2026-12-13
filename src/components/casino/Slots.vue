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

/** « Shlag-O-Matic » : trois rouleaux, une ligne, mises de 5 à 250 jetons. */
const emit = defineEmits<{ (e: 'result', payload: { bet: number, payout: number }): void, (e: 'goCounter'): void }>()
const casino = useCasinoStore()
const { t } = useI18n()

const GLYPH: Record<SlotSymbol, string> = {
  beer: '🍺',
  paper: '🧻',
  frog: '🐸',
  poop: '💩',
  diamond: '💎',
  seven: '7️⃣',
}
const CELL = 64
const STAKES = [5, 10, 25, 50, 100, 250]
const stake = ref(10)
const spinning = ref(false)
const reels = ref<SlotSymbol[]>(['seven', 'diamond', 'seven'])
const result = ref<{ bet: number, payout: number } | null>(null)
const held = ref(0)
const strips = ref<HTMLElement[]>([])
const lever = ref<HTMLElement | null>(null)

const shown = computed(() => casino.chips - held.value)
const canSpin = computed(() => !spinning.value && stake.value >= SLOT_MIN_STAKE && shown.value >= stake.value)

/** Bande d'un rouleau : symboles aléatoires puis le symbole d'arrêt en dernier. */
const bands = ref<SlotSymbol[][]>([[], [], []])
function buildBand(final: SlotSymbol): SlotSymbol[] {
  const band: SlotSymbol[] = []
  for (let i = 0; i < 18; i++)
    band.push(SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)])
  band.push(final)
  return band
}
bands.value = reels.value.map(s => [s])

function setStake(v: number) {
  stake.value = Math.min(v, SLOT_MAX_STAKE)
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
  bands.value = res.reels.map(buildBand)
  await nextTick()
  void animateTo(lever.value, [
    { transform: 'rotate(0deg)' },
    { transform: 'rotate(55deg)', offset: 0.3 },
    { transform: 'rotate(0deg)' },
  ], { duration: 500 })
  const durations = [1300, 1800, 2300]
  await Promise.all(strips.value.map((el, i) => {
    const dist = (bands.value[i].length - 1) * CELL
    return animateTo(el, [
      { transform: 'translateY(0)' },
      { transform: `translateY(-${dist}px)` },
    ], {
      duration: durations[i],
      easing: 'cubic-bezier(.3,.1,.2,1)',
    })
  }))
  strips.value.forEach((el) => {
    if (el)
      el.style.transform = ''
  })
  await wait(50)
  reels.value = res.reels
  bands.value = res.reels.map(s => [s])
  // le décalage animé est déjà retiré avec la bande
  held.value = 0
  result.value = { bet: res.stake, payout: res.payout }
  spinning.value = false
  emit('result', { bet: res.stake, payout: res.payout })
}

const rtp = computed(() => (slotRtp() * 100).toFixed(1))
</script>

<template>
  <div class="grid gap-3" lg="grid-cols-[22rem_1fr]">
    <!-- La machine -->
    <div class="mx-auto max-w-sm w-full flex flex-col items-center gap-3 border-4 border-amber-500 rounded-3xl bg-red-900 p-4">
      <div class="rounded-lg bg-black px-4 py-1 text-center text-sm text-amber-300 tracking-widest font-mono" aria-hidden="true">
        SHLAG-O-MATIC
      </div>
      <div class="relative flex items-stretch gap-2">
        <div class="flex gap-1 rounded-xl bg-amber-100 p-2">
          <div
            v-for="(band, i) in bands"
            :key="i"
            class="reel overflow-hidden rounded-md bg-white"
            :style="{ height: `${CELL}px`, width: `${CELL}px` }"
          >
            <div :ref="(el) => { if (el) strips[i] = el as HTMLElement }" class="strip">
              <div
                v-for="(s, k) in band"
                :key="k"
                class="flex items-center justify-center text-4xl"
                :style="{ height: `${CELL}px` }"
              >
                {{ GLYPH[s] }}
              </div>
            </div>
          </div>
          <div class="pointer-events-none absolute inset-x-0 top-1/2 h-0.5 bg-red-600/70" aria-hidden="true" />
        </div>
        <button
          type="button"
          class="min-w-11 flex flex-col items-center justify-start disabled:opacity-50"
          :disabled="!canSpin"
          :aria-label="t('components.casino.Slots.pull')"
          @click="spin"
        >
          <span ref="lever" class="block h-14 w-2 rounded bg-gray-300" style="transform-origin: 50% 100%">
            <span class="block h-5 w-5 rounded-full bg-red-500 -ml-1.5 -mt-3" />
          </span>
        </button>
      </div>
      <div class="min-h-10 w-full rounded-lg bg-black px-3 py-1 text-center text-sm text-green-400 font-mono" role="status" aria-live="polite">
        <template v-if="spinning">
          {{ t('components.casino.Slots.spinning') }}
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
        <UiButton type="primary" :disabled="!canSpin" @click="spin">
          {{ t('components.casino.Slots.spin', { n: stake }) }}
        </UiButton>
        <span class="text-xs text-gray-600 dark:text-gray-300">{{ t('components.casino.Slots.balance', { n: shown }) }}</span>
        <UiButton v-if="shown < stake && !spinning" size="sm" variant="tonal" @click="emit('goCounter')">
          {{ t('components.casino.Slots.noChips') }}
        </UiButton>
      </div>
      <!-- Table des gains -->
      <table class="w-full text-left text-sm">
        <caption class="mb-1 text-left text-sm font-semibold">
          {{ t('components.casino.Slots.paytable') }}
        </caption>
        <thead class="sr-only">
          <tr>
            <th>{{ t('components.casino.Slots.symbol') }}</th>
            <th>{{ t('components.casino.Slots.pays') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in [...SLOT_SYMBOLS].reverse()" :key="s" class="border-t border-gray-200 dark:border-gray-700">
            <td class="py-1">
              {{ GLYPH[s].repeat(3) }}
            </td>
            <td class="py-1 text-right font-semibold tabular-nums">
              ×{{ SLOT_TRIPLE[s] }}
            </td>
            <td class="py-1 pl-3 text-right text-xs text-gray-500 tabular-nums">
              {{ SLOT_WEIGHTS[s] }} %
            </td>
          </tr>
          <tr class="border-t border-gray-200 dark:border-gray-700">
            <td class="py-1">
              {{ SLOT_REFUND.map(s => GLYPH[s]).join(' ') }} ×2
            </td>
            <td class="py-1 text-right font-semibold">
              {{ t('components.casino.Slots.refund') }}
            </td>
            <td />
          </tr>
        </tbody>
      </table>
      <details class="text-xs text-gray-600 dark:text-gray-300">
        <summary class="min-h-11 flex cursor-pointer items-center">
          {{ t('components.casino.Slots.oddsTitle') }}
        </summary>
        <p>{{ t('components.casino.Slots.odds', { rtp, min: SLOT_MIN_STAKE, max: SLOT_MAX_STAKE }) }}</p>
      </details>
    </div>
  </div>
</template>
