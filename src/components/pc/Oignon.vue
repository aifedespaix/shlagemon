<script setup lang="ts">
import type { SlipCategory } from '~/data/slipRoad'
import type { SlipDeposit } from '~/stores/slipRoad'
import { priceEggs, slipCategories, slipListing } from '~/data/slipRoad'

/**
 * Oignon : le navigateur du cybercafé de Clito Land (parodie de Tor) et Slip
 * Road, le marché où l'on paie en Shlagémons. Le site ne dit jamais ce qu'il
 * est : c'est le ton, les règles de trois lignes et l'échange qui le disent.
 */
const { t } = useI18n()
const slip = useSlipRoadStore()
const score = useSlipRoadScore()
provide('slipScore', score)

type View = 'boot' | 'market' | 'product' | 'trade' | 'deposits'
const view = ref<View>('boot')
const category = ref<'all' | SlipCategory>('all')
const listingId = ref('')
const exchange = ref<{ listingId: string, deposits: SlipDeposit[] } | null>(null)
const page = ref<HTMLElement | null>(null)
/** L'annonce ouverte se paie en œufs, pas en Shlagémons. */
const paidInEggs = computed(() => {
  const l = slipListing(listingId.value)
  return !!l && !!priceEggs[l.rule]
})

const mottos = [0, 1, 2, 3]
const motto = ref(0)
useIntervalFn(() => {
  motto.value = (motto.value + 1) % mottos.length
}, 4200)

const url = computed(() => view.value === 'boot'
  ? 'oignon://circuit'
  : 'slipr0ad4xkq7vz2.oignon')

function go(next: View) {
  view.value = next
  if (next !== 'trade' && next !== 'boot' && !exchange.value)
    score.mode('browse')
  nextTick(() => page.value?.scrollTo({ top: 0 }))
}

function onReady() {
  slip.booted = true
  if (slip.wantDeposits) {
    slip.wantDeposits = false
    go('deposits')
  }
  else {
    go('market')
  }
  score.mode('browse')
}

function openListing(id: string) {
  listingId.value = id
  go('product')
}

function pickCategory(c: 'all' | SlipCategory) {
  category.value = c
  go('market')
}

function onTraded(deposits: SlipDeposit[]) {
  go('market')
  exchange.value = { listingId: listingId.value, deposits }
}

function closeExchange() {
  exchange.value = null
  go('deposits')
  score.mode('after')
}

onMounted(() => score.start())
onBeforeUnmount(() => score.stop())
defineExpose({
  openDeposits: () => go('deposits'),
})
</script>

<template>
  <div class="relative min-h-0 flex flex-1 flex-col bg-[#2b1a36] text-[#e8dcf0]">
    <div class="flex items-end gap-0.5 bg-[#241530] px-2 pt-1.5">
      <div class="max-w-48 flex items-center gap-1.5 truncate rounded-t-lg bg-[#4a2c5e] px-3 py-1.5 text-xs">
        <span class="h-3.5 w-3.5 shrink-0 rounded-full bg-[#b07dd0]" aria-hidden="true" />
        {{ view === 'boot' ? t('components.pc.Oignon.tabConnecting') : 'Slip Road' }}
      </div>
    </div>
    <div class="flex items-center gap-2 bg-[#4a2c5e] px-2 py-1.5">
      <span class="w-5 text-center text-[#d9c5e6]" aria-hidden="true">‹</span>
      <span class="w-5 text-center text-[#d9c5e6]" aria-hidden="true">›</span>
      <div class="min-w-0 flex flex-1 items-center gap-2 truncate rounded-md bg-[#2b1a36] px-2.5 py-1 text-xs font-mono">
        <span class="h-3.5 w-3.5 shrink-0 rounded-full bg-[#b07dd0]" aria-hidden="true" />
        {{ url }}
      </div>
      <span class="hidden gap-0.5 sm:flex" :title="t('components.pc.Oignon.circuit')" aria-hidden="true">
        <i v-for="i in 3" :key="i" class="block h-1.5 w-1.5 rounded-full bg-[#7fb069]" />
      </span>
    </div>

    <div ref="page" class="min-h-0 flex-1 overflow-auto bg-[#0c0a0d] text-[#d9d2c3]">
      <PcOignonBoot v-if="view === 'boot'" :quick="slip.booted" @ready="onReady" />
      <div v-else class="min-h-full flex flex-col" style="container-type: inline-size">
        <header class="flex items-center gap-3 border-b border-[#2b2530] px-4 py-3">
          <div class="text-lg font-extrabold tracking-[0.14em]">
            SLIP<span class="text-[#b3262e]">·</span>ROAD
          </div>
          <div class="ml-auto hidden text-right text-xs text-[#8d8696] font-mono sm:block">
            {{ t('components.pc.Oignon.who') }}<br>{{ t('components.pc.Oignon.circuitNight') }}
          </div>
        </header>
        <p class="m-0 min-h-7 bg-[#7e1a20] px-4 py-1.5 text-xs text-[#f1d9d9] tracking-wide font-mono transition-opacity" aria-live="off">
          {{ t(`components.pc.Oignon.motto.${motto}`) }}
        </p>
        <div class="min-h-0 flex flex-1 flex-col [@container(min-width:700px)]:flex-row">
          <nav class="flex shrink-0 gap-1 overflow-x-auto border-b border-[#2b2530] p-2 text-sm [@container(min-width:700px)]:w-48 [@container(min-width:700px)]:flex-col [@container(min-width:700px)]:border-b-0 [@container(min-width:700px)]:border-r [@container(min-width:700px)]:p-3" :aria-label="t('components.pc.Oignon.categories')">
            <button
              v-for="c in slipCategories"
              :key="c"
              type="button"
              class="whitespace-nowrap rounded-md px-2 py-1.5 text-left"
              :class="view !== 'deposits' && category === c ? 'bg-[#1c1820] shadow-[inset_3px_0_0_#b3262e]' : 'hover:bg-[#1c1820]'"
              @click="pickCategory(c)"
            >
              {{ t(`components.pc.Oignon.category.${c}`) }}
            </button>
            <span class="mt-2 hidden px-2 text-[11px] text-[#8d8696] tracking-widest [@container(min-width:700px)]:block">{{ t('components.pc.Oignon.account') }}</span>
            <button
              type="button"
              class="whitespace-nowrap rounded-md px-2 py-1.5 text-left"
              :class="view === 'deposits' ? 'bg-[#1c1820] shadow-[inset_3px_0_0_#b3262e]' : 'hover:bg-[#1c1820]'"
              @click="go('deposits')"
            >
              {{ t('components.pc.Oignon.deposits.nav') }}{{ slip.deposits.length ? ` (${slip.deposits.length})` : '' }}
            </button>
            <p class="mt-3 hidden border-t border-[#2b2530] pt-2.5 text-[11.5px] text-[#8d8696] leading-relaxed font-mono [@container(min-width:700px)]:block">
              {{ t('components.pc.Oignon.rules1') }}<br>{{ t('components.pc.Oignon.rules2') }}<br>{{ t('components.pc.Oignon.rules3') }}
            </p>
          </nav>
          <main class="min-w-0 flex-1 p-4 pb-10">
            <PcOignonMarket v-if="view === 'market'" :category="category" @open="openListing" />
            <PcOignonProduct v-else-if="view === 'product'" :id="listingId" @back="go('market')" @trade="go('trade')" />
            <PcOignonEggTrade v-else-if="view === 'trade' && paidInEggs" :id="listingId" @back="go('product')" @terms="go('product')" @done="go('market')" />
            <PcOignonTrade v-else-if="view === 'trade'" :id="listingId" @back="go('product')" @terms="go('product')" @traded="onTraded" />
            <PcOignonDeposits v-else />
          </main>
        </div>
      </div>
    </div>
    <PcOignonExchange v-if="exchange" :listing-id="exchange.listingId" :deposits="exchange.deposits" @done="closeExchange" />
  </div>
</template>
