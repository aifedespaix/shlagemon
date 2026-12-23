<script setup lang="ts">
import { lootTiers } from '~/data/lootbox/tiers'
import { dayKey } from '~/utils/dayKey'
import { formatPlaytime } from '~/utils/dexStats'
import { lastDays } from '~/utils/statsLog'

const { t } = useI18n()
const dex = useShlagedexStore()
const stats = useStatsStore()
const quests = useQuestsStore()
const playtime = usePlaytimeStore()
const calendar = useLoginCalendarStore()
const achievements = useAchievementsStore()
const { fmt } = useNumberFormat()
const k = 'components.stats.Adventure'

function line(key: string, value: string, tone?: 'bad') {
  return {
    label: t(`${k}.${key}`),
    value,
    tone,
  }
}
const tally = (key: string) => fmt(achievements.counters.tallies[key] ?? 0)

const tiles = computed(() => [
  {
    label: t(`${k}.playtime`),
    value: formatPlaytime(playtime.seconds),
  },
  {
    label: t(`${k}.days`),
    value: fmt(calendar.total),
  },
  {
    label: t(`${k}.assiduity`),
    value: fmt(calendar.bestStreak),
    sub: t(`${k}.inRow`),
  },
  {
    label: t(`${k}.achievements`),
    value: fmt(achievements.unlockedList.length),
    sub: `/ ${achievements.list.length}`,
    percent: (achievements.unlockedList.length / Math.max(1, achievements.list.length)) * 100,
  },
])

/** La plus ancienne date de capture encore connue. */
const first = computed(() => {
  const mon = [...dex.shlagemons].sort((a, b) => a.captureDate.localeCompare(b.captureDate))[0]
  return mon
    ? t(mon.base.name)
    : '–'
})

const boards = computed(() => [
  {
    id: 'shinies',
    rows: [
      line('shinyCaught', fmt(achievements.counters.shiny)),
      line('shinySeen', fmt(stats.shinySeen)),
      line('drought', t(`${k}.fights`, {
        n: fmt(stats.longestDrought),
      })),
      line('first', first.value),
    ],
  },
  {
    id: 'care',
    rows: [
      line('hatch', tally('hatch')),
      line('breed', tally('breed')),
      line('dojo', tally('dojo')),
      line('expedition', tally('expedition')),
      line('burnout', tally('burnout')),
    ],
  },
])

const travel = computed(() => [
  line('quests', fmt(Object.keys(quests.done).length)),
  line('claimed', fmt(Object.keys(quests.claimed).length)),
  line('trips', fmt(stats.trips)),
  line('rests', fmt(stats.rests)),
])

const loot = computed(() => Object.keys(lootTiers).flatMap((tier) => {
  const n = stats.boxes[tier] ?? 0
  return n
    ? [
        {
          label: t(`components.lootbox.tier.${tier}`),
          value: n,
          text: fmt(n),
        },
      ]
    : []
}))
const lootTotals = computed(() => [
  line('opened', tally('box')),
  line('items', fmt(stats.boxItems)),
])

const hours = computed(() => stats.hours.map((sec, h) => ({ value: sec, tip: `${h} h : ${formatPlaytime(sec)}` })))

const calendarDays = computed(() => {
  const list = lastDays(stats.days, 30, Date.now(), dayKey)
  const max = Math.max(1, ...list.map(d => d.sec))
  return list.map(d => ({
    tip: `${d.d} : ${formatPlaytime(d.sec)}`,
    alpha: d.sec
      ? 0.3 + (d.sec / max) * 0.7
      : 0.08,
  }))
})
</script>

<template>
  <div class="flex flex-col gap-2.5">
    <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <StatsTile v-for="tile in tiles" :key="tile.label" v-bind="tile" />
    </div>
    <StatsZones />
    <div class="grid gap-2.5 md:grid-cols-2">
      <StatsCard :title="t(`${k}.journey`)">
        <StatsLines :rows="travel" />
      </StatsCard>
      <StatsCard :title="t(`${k}.loot`)">
        <StatsBars :rows="loot" />
        <StatsLines :rows="lootTotals" class="mt-1.5" />
      </StatsCard>
    </div>
    <StatsCard :title="t(`${k}.hours`)">
      <StatsColumns :items="hours" :axis="['0 h', '6 h', '12 h', '18 h', '23 h']" />
    </StatsCard>
    <div class="grid gap-2.5 md:grid-cols-2">
      <StatsCard :title="t(`${k}.month`)" :note="t(`${k}.monthNote`)">
        <div class="grid grid-cols-10 gap-1">
          <span v-for="(day, i) in calendarDays" :key="i" v-tooltip="day.tip" class="aspect-square rounded-sm bg-brand-500" :style="{ opacity: day.alpha }" />
        </div>
      </StatsCard>
      <StatsCard v-for="board in boards" :key="board.id" :title="t(`${k}.${board.id}`)">
        <StatsLines :rows="board.rows" />
      </StatsCard>
    </div>
  </div>
</template>
