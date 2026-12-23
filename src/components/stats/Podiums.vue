<script setup lang="ts">
import type { PodiumRow } from './Podium.vue'
import type { DexShlagemon } from '~/type/shlagemon'
import { allShlagemons } from '~/data/shlagemons'
import { formatPlaytime, podium } from '~/utils/dexStats'
import { totalCaptures } from '~/utils/monRecord'

const { t } = useI18n()
const dex = useShlagedexStore()
const stats = useStatsStore()
const anomaly = useAnomalyStore()
const { fmt } = useNumberFormat()
const k = 'components.stats.Podiums'
const baseById = Object.fromEntries(allShlagemons.map(b => [b.id, b]))

function ofMons(value: (m: DexShlagemon) => number, label: (v: number, m: DexShlagemon) => string): PodiumRow[] {
  return podium(dex.shlagemons, value).map(({ item, value }) => ({
    key: item.id,
    base: item.base,
    mon: item,
    value: label(value, item),
  }))
}

function ofSpecies(value: (id: string) => number): PodiumRow[] {
  return podium(Object.keys(stats.species).filter(id => baseById[id]), value).map(({ item, value }) => ({
    key: item,
    base: baseById[item],
    mon: dex.shlagemons.find(m => m.base.id === item),
    value: fmt(value),
  }))
}

const boards = computed(() => [
  {
    id: 'captured',
    rows: ofMons(totalCaptures, v => `×${fmt(v)}`),
  },
  {
    id: 'fights',
    rows: ofMons(m => m.record?.fights ?? 0, v => fmt(v)),
  },
  {
    id: 'kos',
    rows: ofMons(m => m.record?.kos ?? 0, v => fmt(v)),
  },
  {
    id: 'downs',
    rows: ofMons(m => m.record?.downs ?? 0, v => fmt(v)),
  },
  {
    id: 'main',
    rows: ofMons(m => m.record?.mainSec ?? 0, v => formatPlaytime(v)),
  },
  {
    id: 'victims',
    rows: ofSpecies(id => stats.species[id].beat ?? 0),
  },
  {
    id: 'nemesis',
    rows: ofSpecies(id => stats.species[id].ko ?? 0),
  },
  {
    id: 'balls',
    rows: ofSpecies(id => stats.species[id].balls ?? 0),
  },
  {
    id: 'hit',
    rows: ofMons(m => m.record?.bestHit ?? 0, v => fmt(v)),
  },
  // Le niveau départage d'abord, la rareté ensuite.
  {
    id: 'strongest',
    rows: ofMons(m => m.lvl * 1000 + m.rarity, (_, m) => t(`${k}.lvl`, {
      n: Math.min(m.lvl, anomaly.maxLevel),
    })),
  },
])

const forgotten = computed(() => dex.shlagemons.filter(m => !m.record?.fights))
</script>

<template>
  <div class="flex flex-col gap-2.5">
    <p class="text-xs opacity-60">
      {{ t(`${k}.hint`) }}
    </p>
    <div class="grid gap-2.5 md:grid-cols-3 sm:grid-cols-2">
      <StatsPodium v-for="board in boards" :key="board.id" :title="t(`${k}.${board.id}`)" :rows="board.rows" />
    </div>
    <StatsCard v-if="forgotten.length" :title="t(`${k}.forgotten`)" :note="t(`${k}.forgottenNote`, { n: forgotten.length })">
      <div class="tiny-scrollbar flex gap-1.5 overflow-x-auto pb-1" data-swipe-ignore>
        <span v-for="mon in forgotten.slice(0, 40)" :key="mon.id" class="block h-11 w-11 shrink-0 opacity-60 grayscale">
          <ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" class="object-contain" />
        </span>
      </div>
    </StatsCard>
  </div>
</template>
