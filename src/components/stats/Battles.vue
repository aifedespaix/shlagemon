<script setup lang="ts">
import type { BallId } from '~/data/items/shlageball'
import { balls as ballItems } from '~/data/items/shlageball'
import { allShlagemons } from '~/data/shlagemons'
import { zonesData } from '~/data/zones'

const { t } = useI18n()
const stats = useStatsStore()
const achievements = useAchievementsStore()
const battleStats = useBattleStatsStore()
const progress = useZoneProgressStore()
const finalBoss = useFinalBossStore()
const anomaly = useAnomalyStore()
const { fmt } = useNumberFormat()
const k = 'components.stats.Battles'

const wins = computed(() => achievements.counters.wins)
const losses = computed(() => battleStats.losses)
const winRate = computed(() => wins.value + losses.value
  ? Math.round((wins.value / (wins.value + losses.value)) * 100)
  : 0)

const hitName = computed(() => {
  const base = allShlagemons.find(b => b.id === stats.bestHitMon)
  return base
    ? t(base.name)
    : undefined
})

const tiles = computed(() => [
  {
    label: t(`${k}.streak`),
    value: fmt(stats.bestStreak),
  },
  {
    label: t(`${k}.hit`),
    value: fmt(stats.bestHit),
    sub: hitName.value,
  },
  {
    label: t(`${k}.clicks`),
    value: fmt(stats.clicks),
  },
  {
    label: t(`${k}.cps`),
    value: fmt(stats.bestCps, 1),
    sub: t(`${k}.cpsUnit`),
  },
])

const ballRows = computed(() => ballItems.flatMap((item) => {
  const stat = stats.balls[item.id as BallId]
  if (!stat?.thrown)
    return []
  const percent = Math.round((stat.caught / stat.thrown) * 100)
  // Barres en pourcentage absolu : la plus longue possible vaut 100 %.
  return [
    {
      label: t(item.name),
      value: percent,
      text: `${percent} %`,
    },
  ]
}))

const luckRows = computed(() => ballItems.flatMap((item) => {
  const fortune = stats.luck[item.id as BallId]
  if (!fortune)
    return []
  const gap = Math.round(fortune.caught - fortune.expected)
  return [
    {
      label: t(item.name),
      value: gap,
      text: `${gap > 0
        ? '+'
        : ''}${fmt(gap)}`,
    },
  ]
}))

const zoneRows = computed(() => Object.entries(progress.wins)
  .sort((a, b) => b[1] - a[1])
  .slice(0, 5)
  .flatMap(([id, n]) => {
    const zone = zonesData.find(z => z.id === id)
    return zone
      ? [
          {
            label: t(zone.name),
            value: n,
            text: fmt(n),
          },
        ]
      : []
  }))

const outcomes = computed(() => [
  {
    label: t(`${k}.wins`),
    value: wins.value,
  },
  {
    label: t(`${k}.lossesShort`),
    value: losses.value - battleStats.kingLosses,
  },
  {
    label: t(`${k}.kingLosses`),
    value: battleStats.kingLosses,
  },
])

const perCatch = computed(() => {
  const all = Object.values(stats.balls)
  const caught = all.reduce((n, b) => n + (b?.caught ?? 0), 0)
  return caught
    ? (all.reduce((n, b) => n + (b?.thrown ?? 0), 0) / caught).toFixed(1)
    : '–'
})

const ballTotals = computed(() => [
  {
    label: t(`${k}.thrown`),
    value: fmt(Object.values(stats.balls).reduce((n, b) => n + (b?.thrown ?? 0), 0)),
  },
  {
    label: t(`${k}.perCatch`),
    value: perCatch.value,
  },
  {
    label: t(`${k}.misses`),
    value: fmt(stats.longestMissStreak),
  },
])

const count = (record: Record<string, boolean>) => Object.values(record).filter(Boolean).length

const trophies = computed(() => [
  {
    label: t(`${k}.kings`),
    value: fmt(count(progress.kingsDefeated)),
  },
  {
    label: t(`${k}.arenas`),
    value: fmt(count(progress.arenasCompleted)),
  },
  {
    label: t(`${k}.trainers`),
    value: fmt(stats.trainersBeaten),
  },
  {
    label: t(`${k}.stronger`),
    value: fmt(achievements.counters.winsStronger),
  },
  {
    label: t(`${k}.ambushes`),
    value: fmt(achievements.counters.ambushWins),
  },
  ...(anomaly.active || anomaly.bossDefeated
    ? [
        {
          label: t(`${k}.fascists`),
          value: fmt(achievements.counters.fachKills),
        },
        {
          label: t(`${k}.boss`),
          value: fmt(finalBoss.attempts),
        },
      ]
    : []),
])
</script>

<template>
  <div class="flex flex-col gap-2.5">
    <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <StatsTile v-for="tile in tiles" :key="tile.label" v-bind="tile" />
    </div>
    <div class="grid gap-2.5 md:grid-cols-2">
      <StatsCard :title="t(`${k}.ratio`)">
        <StatsDonut :parts="outcomes" :center="`${winRate} %`" />
      </StatsCard>
      <StatsCard :title="t(`${k}.balls`)" :note="t(`${k}.success`)">
        <StatsBars :rows="ballRows" :scale="100" />
        <StatsLines :rows="ballTotals" class="mt-1.5" />
      </StatsCard>
      <StatsCard :title="t(`${k}.luck`)" :note="t(`${k}.luckNote`)">
        <StatsBars :rows="luckRows" signed />
      </StatsCard>
      <StatsCard :title="t(`${k}.zones`)">
        <StatsBars :rows="zoneRows" />
      </StatsCard>
      <StatsCard :title="t(`${k}.trophies`)">
        <StatsLines :rows="trophies" />
      </StatsCard>
    </div>
  </div>
</template>
