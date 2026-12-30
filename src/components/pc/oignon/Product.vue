<script setup lang="ts">
import { slipListing } from '~/data/slipRoad'

/** Fiche d'une annonce : le texte vend, les avis et les conditions disent le reste. */
const props = defineProps<{ id: string }>()
const emit = defineEmits<{ trade: [], back: [] }>()

const { t, te } = useI18n()
const slip = useSlipRoadStore()
const listing = computed(() => slipListing(props.id)!)
const tab = ref<'desc' | 'reviews' | 'terms'>('desc')
const why = computed(() => slip.unavailable(listing.value))
const reviews = computed(() => Array.from({ length: listing.value.reviews }, (_, i) => `data.slipRoad.${props.id}.review${i + 1}`).filter(k => te(`${k}.text`)))
</script>

<template>
  <div v-if="listing">
    <button type="button" class="mb-3 text-xs text-[#c9a0a4] underline" @click="emit('back')">
      ← {{ t('components.pc.Oignon.backToMarket') }}
    </button>
    <div class="grid gap-4 [@container(min-width:700px)]:grid-cols-[1.25fr_1fr]">
      <div class="min-w-0">
        <div class="flex items-center gap-3">
          <span class="h-16 w-16 flex shrink-0 items-center justify-center border border-[#2b2530] rounded-lg bg-[#141116]"><span :class="listing.icon" class="text-4xl" aria-hidden="true" /></span>
          <div class="min-w-0">
            <h2 class="m-0 text-lg leading-tight">
              {{ t(`data.slipRoad.${id}.title`) }}
            </h2>
            <div class="text-xs text-[#8d8696]">
              {{ t(`data.slipRoad.${id}.short`) }}
            </div>
          </div>
        </div>
        <div class="my-3 flex gap-1 border-b border-[#2b2530]" role="tablist">
          <button
            v-for="k in (['desc', 'reviews', 'terms'] as const)"
            :key="k"
            type="button"
            role="tab"
            :aria-selected="tab === k"
            class="border-b-2 px-3 py-2 text-sm"
            :class="tab === k ? 'border-[#b3262e] text-[#d9d2c3]' : 'border-transparent text-[#8d8696]'"
            @click="tab = k"
          >
            {{ t(`components.pc.Oignon.tab.${k}`, { n: reviews.length }) }}
          </button>
        </div>
        <p v-if="tab === 'desc'" class="text-sm leading-relaxed">
          {{ t(`data.slipRoad.${id}.short`) }}
          <br><br>
          {{ listing.unique ? t('components.pc.Oignon.desc.unique') : t('components.pc.Oignon.desc.normal') }}
        </p>
        <ul v-else-if="tab === 'reviews'" class="m-0 list-none p-0 text-sm">
          <li v-for="k in reviews" :key="k" class="border-t border-[#2b2530] py-2">
            <span class="text-xs text-[#c9922e]">{{ '★'.repeat(Number(t(`${k}.stars`))) }}{{ '☆'.repeat(5 - Number(t(`${k}.stars`))) }}</span>
            <b> {{ t(`${k}.user`) }}</b>
            <span class="text-xs text-[#8d8696]"> · {{ t(`${k}.when`) }}</span>
            <br>{{ t(`${k}.text`) }}
          </li>
        </ul>
        <div v-else class="text-xs text-[#9a93a3] leading-relaxed">
          <i>{{ t('components.pc.Oignon.terms.lead') }}</i>
          <p>{{ t(`data.slipRoad.${id}.conds`) }}</p>
          <p>{{ t('components.pc.Oignon.terms.tail') }}</p>
        </div>
      </div>
      <div class="min-w-0 flex flex-col gap-3">
        <div class="border border-[#2b2530] rounded-lg bg-[#141116] p-3">
          <h3 class="m-0 mb-2 text-xs text-[#8d8696] tracking-widest">
            {{ t('components.pc.Oignon.seller') }}
          </h3>
          <div class="font-semibold">
            {{ t(`data.slipRoad.${id}.seller`) }}
          </div>
          <div class="text-xs text-[#c9922e]">
            {{ '★'.repeat(Math.round(listing.rating)) }} <span class="text-[#8d8696]">{{ listing.rating.toFixed(1) }}</span>
          </div>
          <div class="mt-1 text-xs text-[#9a93a3]">
            {{ t('components.pc.Oignon.sellerMeta', { n: listing.sales, since: t(`data.slipRoad.${id}.since`) }) }}
          </div>
        </div>
        <div class="border border-[#2b2530] rounded-lg bg-[#141116] p-3">
          <h3 class="m-0 mb-2 text-xs text-[#8d8696] tracking-widest">
            {{ t('components.pc.Oignon.price') }}
          </h3>
          <div class="mb-3 text-base font-semibold">
            {{ t(`components.pc.Oignon.rule.${listing.rule}`) }}
          </div>
          <button
            type="button"
            class="w-full border border-[#b3262e] rounded-lg bg-[#b3262e] px-4 py-2 text-white font-bold disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="!!why"
            @click="emit('trade')"
          >
            {{ t('components.pc.Oignon.trade') }}
          </button>
          <p class="m-0 mt-2 text-xs text-[#9a93a3]">
            {{ why ? t(`components.pc.Oignon.unavailable.${why}`) : t('components.pc.Oignon.escrow') }}
          </p>
        </div>
      </div>
    </div>
  </div>
</template>
