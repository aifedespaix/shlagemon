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

const ballRows = computed(() => ballItems.map((item) => {
  const stat = stats.balls[item.id as BallId]
  return {
    id: item.id,
    name: t(item.name),
    thrown: stat?.thrown ?? 0,
    percent: stat?.thrown
      ? Math.round((stat.caught / stat.thrown) * 100)
      : 0,
  }
}).filter(row => row.thrown))

const ballTotals = computed(() => [
  {
    label: t(`${k}.thrown`),
    value: fmt(Object.values(stats.balls).reduce((n, b) => n + (b?.thrown ?? 0), 0)),
  },
  {
    label: t(`${k}.misses`),
    value: fmt(stats.longestMissStreak),
  },
])

const count = (record: Record<string, boolean>) => Object.values(record).filter(Boolean).length

const favoriteZone = computed(() => {
  const [id, n] = Object.entries(progress.wins).sort((a, b) => b[1] - a[1])[0] ?? []
  const zone = zonesData.find(z => z.id === id)
  return zone
    ? `${t(zone.name)} · ${fmt(n)}`
    : '–'
})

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
  {
    label: t(`${k}.zone`),
    value: favoriteZone.value,
  },
])
</script>

<template>
  <div class="flex flex-col gap-2.5">
    <StatsCard :title="t(`${k}.ratio`)" :note="t(`${k}.rate`, { n: winRate })">
      <div class="h-3 flex overflow-hidden rounded-full bg-gray-500/25">
        <span class="bg-emerald-600" :style="{ width: `${winRate}%` }" />
        <span v-if="losses" class="flex-1 bg-red-600" />
      </div>
      <StatsLines
        class="mt-1"
        :rows="[
          { label: t(`${k}.wins`), value: fmt(wins) },
          { label: t(`${k}.losses`), value: `${fmt(losses)} · ${fmt(battleStats.kingLosses)}` },
        ]"
      />
    </StatsCard>
    <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <StatsTile v-for="tile in tiles" :key="tile.label" v-bind="tile" />
    </div>
    <div class="grid gap-2.5 md:grid-cols-2">
      <StatsCard :title="t(`${k}.balls`)" :note="t(`${k}.success`)">
        <p v-if="!ballRows.length" class="text-xs opacity-60">
          {{ t('components.stats.Modal.empty') }}
        </p>
        <div v-else class="flex flex-col gap-1 text-xs">
          <div v-for="row in ballRows" :key="row.id" class="grid grid-cols-[7.5rem_1fr_3rem] items-center gap-2">
            <span class="truncate">{{ row.name }}</span>
            <span class="h-1.5 overflow-hidden rounded-full bg-gray-500/25">
              <span class="block h-full rounded-full bg-brand-500" :style="{ width: `${row.percent}%` }" />
            </span>
            <b class="text-right tabular-nums">{{ row.percent }} %</b>
          </div>
        </div>
        <StatsLines :rows="ballTotals" class="mt-1.5" />
      </StatsCard>
      <StatsCard :title="t(`${k}.trophies`)">
        <StatsLines :rows="trophies" />
      </StatsCard>
    </div>
  </div>
</template>
