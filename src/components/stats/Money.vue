<script setup lang="ts">
import { CASINO_GAMES, MONEY_KINDS } from '~/utils/statsLog'

const { t, locale } = useI18n()
const stats = useStatsStore()
const casino = useCasinoStore()
const etron = useEtronStore()
const game = useGameStore()
const anomaly = useAnomalyStore()
const { fmt } = useNumberFormat()
const k = 'components.stats.Money'

function signed(n: number) {
  return `${n < 0
    ? '−'
    : n > 0
      ? '+'
      : ''}${fmt(Math.abs(n))}`
}
function tone(n: number) {
  return n < 0
    ? 'bad' as const
    : n > 0
      ? 'good' as const
      : undefined
}

/** Réalisé à la vente : encaissé moins ce que les actions vendues avaient coûté. */
const realised = computed(() => stats.bourse.invested || stats.bourse.cashed
  ? stats.bourse.cashed - Math.max(0, stats.bourse.invested - etron.shares * etron.average)
  : 0)
const casinoNet = computed(() => casino.totalWon - casino.totalWagered)

const tiles = computed(() => [
  {
    label: t(`${k}.earned`),
    value: fmt(stats.dollarsEarned),
  },
  {
    label: t(`${k}.spent`),
    value: fmt(stats.dollarsSpent),
  },
  {
    label: t(`${k}.etrc`),
    value: signed(Math.round(realised.value)),
    tone: tone(realised.value),
    sub: t(`${k}.realised`),
  },
  {
    label: t(`${k}.casino`),
    value: signed(casinoNet.value),
    tone: tone(casinoNet.value),
    sub: t(`${k}.wagered`, {
      n: fmt(casino.totalWagered),
    }),
  },
])

const sources = computed(() => MONEY_KINDS.map(kind => ({
  label: t(`${k}.kind.${kind}`),
  value: stats.income[kind] ?? 0,
})))
const sinks = computed(() => MONEY_KINDS
  .map(kind => ({
    label: t(`${k}.kind.${kind}`),
    value: stats.spending[kind] ?? 0,
    text: fmt(stats.spending[kind] ?? 0),
  }))
  .filter(r => r.value > 0)
  .sort((a, b) => b.value - a.value))

const course = computed(() => etron.hours.slice(-72).map(([at, price]) => ({
  value: price,
  tip: `${new Date(at).toLocaleDateString(locale.value, { weekday: 'short', hour: '2-digit' })} : ${fmt(price)}`,
})))

const market = computed(() => [
  {
    label: t(`${k}.invested`),
    value: fmt(stats.bourse.invested),
  },
  {
    label: t(`${k}.cashed`),
    value: fmt(stats.bourse.cashed),
  },
  {
    label: t(`${k}.shares`),
    value: fmt(etron.shares),
  },
  {
    label: t(`${k}.latent`),
    value: signed(Math.round(etron.gain)),
  },
  {
    label: t(`${k}.best`),
    value: signed(stats.bourse.best),
  },
  {
    label: t(`${k}.worst`),
    value: signed(stats.bourse.worst),
    tone: stats.bourse.worst < 0
      ? 'bad' as const
      : undefined,
  },
])

const games = computed(() => CASINO_GAMES.flatMap((id) => {
  const stat = stats.casino[id]
  if (!stat)
    return []
  const net = stat.won - stat.wagered
  return [
    {
      label: t(`${k}.game.${id}`),
      value: net,
      text: signed(net),
    },
  ]
}))
</script>

<template>
  <div class="flex flex-col gap-2.5">
    <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <StatsTile v-for="tile in tiles" :key="tile.label" v-bind="tile" />
    </div>
    <div class="grid gap-2.5 md:grid-cols-2">
      <StatsCard :title="t(`${k}.sources`)">
        <StatsDonut :parts="sources" :center="fmt(sources.reduce((s, p) => s + p.value, 0))" />
      </StatsCard>
      <StatsCard :title="t(`${k}.sinks`)">
        <StatsBars :rows="sinks" />
      </StatsCard>
      <StatsCard :title="t(`${k}.course`)" :note="etron.shares ? t(`${k}.average`, { n: fmt(Math.round(etron.average)) }) : undefined">
        <StatsTrend :points="course" :axis="[t(`${k}.before`), t(`${k}.now`)]" />
      </StatsCard>
      <StatsCard :title="t(`${k}.market`)">
        <StatsLines :rows="market" />
      </StatsCard>
      <StatsCard :title="t(`${k}.games`)" :note="t(`${k}.gamesNote`)" class="md:col-span-2">
        <StatsBars :rows="games" signed />
      </StatsCard>
      <StatsCard v-if="anomaly.active || anomaly.bossDefeated">
        <StatsLines :rows="[{ label: t(`${k}.shlagpur`), value: fmt(game.shlagpurEarned) }]" />
      </StatsCard>
    </div>
  </div>
</template>
