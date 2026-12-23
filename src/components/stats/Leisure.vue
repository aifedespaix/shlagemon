<script setup lang="ts">
import type { PcGameId } from '~/data/pc/games'
import { miniGames } from '~/data/minigames'
import { musicTracks } from '~/data/musicCatalog'
import { pcGames as PC_GAMES } from '~/data/pc/games'
import { formatPlaytime } from '~/utils/dexStats'
import { pixelsToDataUrl } from '~/utils/pcImage'

const { t } = useI18n()
const stats = useStatsStore()
const achievements = useAchievementsStore()
const library = useMusicLibraryStore()
const splot = useSplotireichyStore()
const pcFiles = usePcFilesStore()
const pcGames = usePcGamesStore()
const slipRoad = useSlipRoadStore()
const bar = useBarStore()
const dex = useShlagedexStore()
const lab = useLaboratoryStore()
const { fmt } = useNumberFormat()
const k = 'components.stats.Leisure'

const tally = (key: string) => fmt(achievements.counters.tallies[key] ?? 0)

const drawings = computed(() => Object.values(pcFiles.nodes).filter(n => n.kind === 'image' && n.pixels && n.parent !== 'trash'))
const gallery = computed(() => drawings.value.slice(-8).map(n => ({
  id: n.id,
  name: n.name,
  src: pixelsToDataUrl(n.pixels!),
})))

const pcWins = computed(() => Object.entries(pcGames.wins)
  .map(([id, n]) => ({
    label: t(`components.pc.Screen.apps.${id}`),
    value: n ?? 0,
    text: fmt(n ?? 0),
  }))
  .filter(r => r.value > 0)
  .sort((a, b) => b.value - a.value))

const favourites = computed(() => Object.entries(stats.plays)
  .sort((a, b) => b[1] - a[1])
  .slice(0, 5)
  .flatMap(([id, n]) => {
    const track = musicTracks.find(m => m.id === id)
    return track
      ? [
          {
            label: track.title,
            value: n,
            text: fmt(n),
          },
        ]
      : []
  }))

/** Temps et victoires de chaque mini-jeu, village et PC confondus. */
const played = computed(() => {
  const village = miniGames.map(game => ({
    label: t(game.name),
    sec: stats.games[game.id]?.sec ?? 0,
    wins: stats.games[game.id]?.wins ?? 0,
  }))
  const pc = Object.keys(PC_GAMES).map(id => ({
    label: t(`components.pc.Screen.apps.${id}`),
    sec: stats.games[`pc:${id}`]?.sec ?? 0,
    wins: pcGames.wins[id as PcGameId] ?? 0,
  }))
  return [
    ...village,
    ...pc,
  ]
    .filter(g => g.sec || g.wins)
    .sort((a, b) => b.sec - a.sec || b.wins - a.wins)
    .map(g => ({
      label: g.label,
      value: t(`${k}.played`, {
        time: formatPlaytime(g.sec),
        n: fmt(g.wins),
      }),
    }))
})

const space = computed(() => [
  {
    label: t(`${k}.asteroids`),
    value: fmt(lab.hits),
  },
  {
    label: t(`${k}.combo`),
    value: fmt(lab.bestCombo),
  },
  {
    label: t(`${k}.waves`),
    value: fmt(lab.wavesWon),
  },
  {
    label: t(`${k}.legendaries`),
    value: fmt(lab.legendaryEncounters),
  },
])

const tiles = computed(() => [
  {
    label: t(`${k}.minigames`),
    value: fmt(achievements.counters.minigameWins),
  },
  {
    label: t(`${k}.pcWins`),
    value: fmt(pcWins.value.reduce((s, r) => s + r.value, 0)),
  },
  {
    label: t(`${k}.tracks`),
    value: fmt(Object.keys(library.heard).length),
    sub: `/ ${musicTracks.length}`,
  },
  {
    label: t(`${k}.drawings`),
    value: fmt(drawings.value.length),
  },
])

const invoice = computed(() => [
  {
    label: t(`${k}.paid`),
    value: fmt(splot.totalPaid),
  },
  {
    label: t(`${k}.charged`),
    value: fmt(splot.daysCharged),
  },
  {
    label: t(`${k}.unsubscribe`),
    value: fmt(splot.unsubscribeAttempts),
  },
  {
    label: t(`${k}.playlists`),
    value: fmt(library.playlists.length),
  },
])

const slip = computed(() => [
  {
    label: t(`${k}.trades`),
    value: fmt(stats.slip.trades),
  },
  {
    label: t(`${k}.scams`),
    value: fmt(stats.slip.scams),
  },
  {
    label: t(`${k}.sabotaged`),
    value: fmt(dex.shlagemons.filter(m => m.sabotage?.attack || m.sabotage?.defense).length),
  },
  {
    label: t(`${k}.eggs`),
    value: fmt(stats.slip.eggs),
  },
])

const nights = computed(() => [
  {
    label: t(`${k}.rounds`),
    value: fmt(achievements.counters.barRounds),
  },
  {
    label: t(`${k}.drunk`),
    value: t(`${k}.minutes`, {
      n: fmt(Math.round(bar.drunkTotalSeconds / 60)),
    }),
  },
  {
    label: t(`${k}.jackpots`),
    value: tally('jackpot'),
  },
  {
    label: t(`${k}.trash`),
    value: tally('trash'),
  },
])
</script>

<template>
  <div class="flex flex-col gap-2.5">
    <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <StatsTile v-for="tile in tiles" :key="tile.label" v-bind="tile" />
    </div>
    <div class="grid gap-2.5 md:grid-cols-2">
      <StatsCard :title="t(`${k}.favourites`)" :note="t(`${k}.plays`)">
        <StatsBars :rows="favourites" />
      </StatsCard>
      <StatsCard :title="t(`${k}.invoice`)">
        <StatsLines :rows="invoice" />
      </StatsCard>
      <StatsCard :title="t(`${k}.games`)" :note="t(`${k}.gamesNote`)">
        <p v-if="!played.length" class="text-xs opacity-60">
          {{ t('components.stats.Modal.empty') }}
        </p>
        <StatsLines v-else :rows="played" />
      </StatsCard>
      <StatsCard v-if="lab.unlocked" :title="t(`${k}.space`)">
        <StatsLines :rows="space" />
      </StatsCard>
      <StatsCard :title="t(`${k}.gallery`)">
        <p v-if="!gallery.length" class="text-xs opacity-60">
          {{ t(`${k}.noDrawing`) }}
        </p>
        <div v-else class="grid grid-cols-4 gap-1.5">
          <img v-for="drawing in gallery" :key="drawing.id" v-tooltip="drawing.name" :src="drawing.src" :alt="drawing.name" class="w-full border border-gray-300 rounded bg-white dark:border-gray-700" style="image-rendering: pixelated">
        </div>
      </StatsCard>
      <StatsCard v-if="slipRoad.discovered" title="Slip Road">
        <StatsLines :rows="slip" />
      </StatsCard>
      <StatsCard :title="t(`${k}.nights`)">
        <StatsLines :rows="nights" />
      </StatsCard>
    </div>
  </div>
</template>
