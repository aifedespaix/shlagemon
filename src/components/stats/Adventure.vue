<script setup lang="ts">
import { formatPlaytime } from '~/utils/dexStats'

const { t } = useI18n()
const dex = useShlagedexStore()
const stats = useStatsStore()
const playtime = usePlaytimeStore()
const calendar = useLoginCalendarStore()
const achievements = useAchievementsStore()
const casino = useCasinoStore()
const game = useGameStore()
const anomaly = useAnomalyStore()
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

const boards = computed(() => {
  const net = casino.totalWon - casino.totalWagered
  return [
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
    {
      id: 'money',
      rows: [
        line('earned', fmt(stats.dollarsEarned)),
        line('spent', fmt(stats.dollarsSpent)),
        ...(anomaly.active || anomaly.bossDefeated
          ? [
              line('shlagpur', fmt(game.shlagpurEarned)),
            ]
          : []),
        line('wagered', fmt(casino.totalWagered)),
        line('won', fmt(casino.totalWon)),
        line('net', `${net < 0
          ? '−'
          : '+'}${fmt(Math.abs(net))}`, net < 0
          ? 'bad'
          : undefined),
      ],
    },
    {
      id: 'fun',
      rows: [
        line('minigames', fmt(achievements.counters.minigameWins)),
        line('rounds', fmt(achievements.counters.barRounds)),
        line('boxes', tally('box')),
        line('jackpots', tally('jackpot')),
      ],
    },
  ]
})
</script>

<template>
  <div class="flex flex-col gap-2.5">
    <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <StatsTile v-for="tile in tiles" :key="tile.label" v-bind="tile" />
    </div>
    <div class="grid gap-2.5 md:grid-cols-2">
      <StatsCard v-for="board in boards" :key="board.id" :title="t(`${k}.${board.id}`)">
        <StatsLines :rows="board.rows" />
      </StatsCard>
    </div>
  </div>
</template>
