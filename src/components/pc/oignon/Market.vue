<script setup lang="ts">
import type { SlipCategory } from '~/data/slipRoad'
import { slipListings } from '~/data/slipRoad'

/** Le marché : annonces par catégorie, prix en Shlagémons. */
defineProps<{ category: 'all' | SlipCategory }>()
const emit = defineEmits<{ open: [id: string] }>()

const { t } = useI18n()
const slip = useSlipRoadStore()
</script>

<template>
  <div>
    <div class="mb-3 flex items-center gap-3 border border-[#2b2530] rounded-lg bg-[#141116] p-3">
      <span class="i-game-icons:garlic text-3xl text-[#b07dd0]" aria-hidden="true" />
      <div class="min-w-0">
        <div class="font-bold">
          {{ t('components.pc.Oignon.welcome.title') }}
        </div>
        <p class="m-0 text-xs text-[#8d8696]">
          {{ t('components.pc.Oignon.welcome.text') }}
        </p>
      </div>
    </div>
    <h2 class="m-0 text-base tracking-wide uppercase">
      {{ t(`components.pc.Oignon.category.${category}`) }}
    </h2>
    <PcOignonEggSell v-if="category === 'oeufs'" class="mt-3" />
    <ul class="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] mt-2 gap-3">
      <li v-for="l in slipListings.filter(x => category === 'all' || x.category === category)" :key="l.id" class="min-w-0">
        <button
          type="button"
          class="relative h-full w-full flex flex-col gap-2 border border-[#2b2530] rounded-lg bg-[#141116] p-3 text-left text-[#d9d2c3] hover:border-[#4a3f52] focus-visible:outline-2 focus-visible:outline-[#b3262e]"
          :class="slip.unavailable(l) ? 'opacity-50' : ''"
          @click="emit('open', l.id)"
        >
          <span class="absolute right-2 top-2 border border-[#5a4620] rounded px-1.5 text-[10px] text-[#c9922e] tracking-wider font-mono">
            {{ slip.unavailable(l) === 'hasWem' ? t('components.pc.Oignon.stock.gone') : l.unique ? t('components.pc.Oignon.stock.unique') : t('components.pc.Oignon.stock.left', { n: slip.left(l) }) }}
          </span>
          <span class="h-11 w-11 flex items-center justify-center rounded-lg bg-[#1c1820]"><span :class="l.icon" class="text-2xl" aria-hidden="true" /></span>
          <span class="text-sm font-semibold leading-tight">{{ t(`data.slipRoad.${l.id}.title`) }}</span>
          <span class="hidden text-xs text-[#8d8696] sm:block">{{ t(`data.slipRoad.${l.id}.short`) }}</span>
          <span class="flex flex-wrap items-center gap-1.5 text-[11px] text-[#8d8696]">
            <span class="text-[#c9922e] tracking-wide">{{ '★'.repeat(Math.round(l.rating)) }}</span>
            {{ t(`data.slipRoad.${l.id}.seller`) }} ({{ l.sales }})
          </span>
          <span class="mt-auto border-t border-[#2b2530] border-dashed pt-2 text-xs">
            {{ t('components.pc.Oignon.against') }} <b class="text-[#e8b0b4]">{{ t(`components.pc.Oignon.rule.${l.rule}`) }}</b>
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>
