<script setup lang="ts">
import { slipEggLots } from '~/data/slipRoad'

/** Rachat d'œufs : des lots, des Shlagpurs, un quota par jour. Les œufs psy partent en dernier. */
const { fmt } = useNumberFormat()
const audio = useAudioStore()
const { t } = useI18n()
const slip = useSlipRoadStore()
const game = useGameStore()
const message = ref('')
const score = inject<ReturnType<typeof useSlipRoadScore> | null>('slipScore', null)

function sell(id: string) {
  const r = slip.sellEggs(id)
  if (r.ok)
    audio.playSynthSfx('slCash')
  message.value = r.ok
    ? t('components.pc.Oignon.eggs.sold', { n: r.shlagpur })
    : t(`components.pc.Oignon.tradeError.${r.reason}`)
}
</script>

<template>
  <section class="mb-5 border border-[#2b2530] rounded-lg bg-[#141116] p-3">
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h3 class="m-0 text-sm tracking-wide uppercase">
        {{ t('components.pc.Oignon.eggs.sellTitle') }}
      </h3>
      <span class="text-xs text-[#8d8696]">{{ t('components.pc.Oignon.eggs.stock', { n: slip.eggTotal }) }} · {{ fmt(game.shlagpur) }} Shlagpurs</span>
    </div>
    <p class="mb-3 mt-1 text-xs text-[#8d8696]">
      {{ t('components.pc.Oignon.eggs.sellText') }}
    </p>
    <ul class="grid m-0 list-none gap-2.5 p-0 sm:grid-cols-3">
      <li v-for="lot in slipEggLots" :key="lot.id" class="flex flex-col gap-2 border border-[#2b2530] rounded-lg bg-[#0c0a0d] p-2.5">
        <div class="text-sm font-semibold">
          {{ t(`components.pc.Oignon.eggs.lot.${lot.id}`) }}
        </div>
        <div class="text-xs text-[#9a93a3]">
          {{ t('components.pc.Oignon.eggs.lotLine', { eggs: lot.eggs, pur: lot.shlagpur }) }}
        </div>
        <div class="text-[11px] text-[#c9922e] font-mono">
          {{ t('components.pc.Oignon.eggs.lotLeft', { n: slip.eggLotsLeft(lot.id) }) }}
        </div>
        <PcOignonHoldButton
          class="mt-auto"
          :duration="1200"
          :disabled="slip.eggLotsLeft(lot.id) < 1 || slip.eggTotal < lot.eggs"
          @progress="p => score?.pulse(60 + p * 70)"
          @done="sell(lot.id)"
        >
          {{ t('components.pc.Oignon.eggs.sell') }}
        </PcOignonHoldButton>
      </li>
    </ul>
    <p v-if="message" class="m-0 mt-2 text-xs text-[#e8b0b4]" role="status">
      {{ message }}
    </p>
  </section>
</template>
