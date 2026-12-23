<script setup lang="ts">
import { allShlagemons } from '~/data/shlagemons'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { formatPlaytime, hasPerfectGenes, rarityHistogram } from '~/utils/dexStats'

const { t, locale } = useI18n()
const dex = useShlagedexStore()
const stats = useStatsStore()
const anomaly = useAnomalyStore()
const { fmt } = useNumberFormat()
const k = 'components.stats.Collection'

const mons = computed(() => dex.shlagemons)
/** Ultra shiny, rareté 200 et niveau 200 restent cachés avant l'anomalie. */
const spoiled = computed(() => anomaly.active || anomaly.bossDefeated)
const total = allShlagemons.length

function average(values: number[]) {
  return values.length
    ? Math.round(values.reduce((sum, v) => sum + v, 0) / values.length)
    : 0
}

const tiles = computed(() => {
  const list = mons.value
  const count = (key: string, test: (m: (typeof list)[number]) => boolean) => {
    const n = list.filter(test).length
    return {
      label: t(`${k}.${key}`),
      value: String(n),
      sub: `/ ${total}`,
      percent: (n / total) * 100,
    }
  }
  const level = average(list.map(m => m.lvl))
  return [
    count('shiny', m => m.isShiny || !!m.ultraUnlocked),
    count('rarity100', m => m.rarity >= 100),
    count('level100', m => m.lvl >= 100),
    {
      label: t(`${k}.level`),
      value: String(level),
      percent: (level / anomaly.maxLevel) * 100,
    },
    ...(spoiled.value
      ? [
          count('ultra', m => !!m.ultraUnlocked),
          count('rarity200', m => m.rarity >= 200),
          count('level200', m => m.lvl >= 200),
        ]
      : [
          count('favorites', m => !!m.favorite),
        ]),
    count('perfect', hasPerfectGenes),
  ]
})

const types = computed(() => {
  const rows = Object.values(shlagemonTypes).map((type) => {
    const list = mons.value.filter(m => m.base.types.some(ty => ty.id === type.id))
    return {
      id: type.id,
      name: t(type.name),
      count: list.length,
      shiny: list.filter(m => m.isShiny || m.ultraUnlocked).length,
    }
  }).filter(row => row.count)
  const max = Math.max(1, ...rows.map(r => r.count))
  return rows.sort((a, b) => b.count - a.count).map(r => ({ ...r, percent: (r.count / max) * 100 }))
})

const bands = computed(() => {
  const list = rarityHistogram(mons.value, spoiled.value)
  const max = Math.max(1, ...list.map(b => b.count))
  return list.map(b => ({ ...b, percent: (b.count / max) * 100 }))
})

const rows = computed(() => [
  {
    label: t(`${k}.sexes`),
    value: `${mons.value.filter(m => m.sex === 'male').length} / ${mons.value.filter(m => m.sex === 'female').length}`,
  },
  {
    label: t(`${k}.rarity`),
    value: String(average(mons.value.map(m => m.rarity))),
  },
])

const completed = computed(() => {
  const done = stats.dexDone
  if (!done?.at) {
    return [
      t(`${k}.before`),
    ]
  }
  return [
    new Date(done.at).toLocaleDateString(locale.value, { day: 'numeric', month: 'long', year: 'numeric' }),
    t(`${k}.after`, {
      time: formatPlaytime(done.playSeconds ?? 0),
    }),
  ]
})
</script>

<template>
  <div class="flex flex-col gap-2.5">
    <StatsCard>
      <div class="flex items-center gap-3">
        <span v-if="dex.activeShlagemon" class="block h-14 w-14 shrink-0">
          <ShlagemonImage :id="dex.activeShlagemon.base.id" :alt="t(dex.activeShlagemon.base.name)" class="object-contain" />
        </span>
        <div class="min-w-0">
          <div class="text-3xl font-extrabold leading-none">
            {{ fmt(mons.length) }}
          </div>
          <div class="text-xs opacity-60">
            {{ t(`${k}.species`) }}
          </div>
        </div>
        <div class="ml-auto text-right text-xs opacity-60">
          <div v-for="line in completed" :key="line">
            {{ line }}
          </div>
        </div>
      </div>
    </StatsCard>
    <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <StatsTile v-for="tile in tiles" :key="tile.label" v-bind="tile" />
    </div>
    <div class="grid gap-2.5 md:grid-cols-2">
      <StatsCard :title="t(`${k}.types`)" :note="t(`${k}.typesNote`)">
        <div class="flex flex-col gap-1 text-xs">
          <div v-for="row in types" :key="row.id" class="grid grid-cols-[6.5rem_1fr_4rem] items-center gap-2">
            <span class="truncate">{{ row.name }}</span>
            <span class="h-1.5 overflow-hidden rounded-full bg-gray-500/25">
              <span class="block h-full rounded-full bg-brand-500" :style="{ width: `${row.percent}%` }" />
            </span>
            <b class="text-right tabular-nums">{{ row.count }} · ✦{{ row.shiny }}</b>
          </div>
        </div>
      </StatsCard>
      <StatsCard :title="t(`${k}.rarities`)">
        <div class="h-28 flex items-end gap-1.5">
          <div v-for="band in bands" :key="band.label" class="h-full min-w-0 flex flex-1 flex-col items-center justify-end gap-0.5 text-[11px]">
            <b class="tabular-nums">{{ band.count }}</b>
            <span class="w-full rounded-t bg-brand-500" :style="{ height: `${band.percent * 0.65}%` }" />
            <span class="opacity-60">{{ band.label }}</span>
          </div>
        </div>
        <StatsLines :rows="rows" class="mt-1.5" />
      </StatsCard>
    </div>
  </div>
</template>
