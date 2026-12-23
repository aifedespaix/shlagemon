<script setup lang="ts">
import { allShlagemons } from '~/data/shlagemons'
import { dayKey } from '~/utils/dayKey'
import { formatPlaytime, podium } from '~/utils/dexStats'
import { lastDays, trainerTitle } from '~/utils/statsLog'

const { t, locale } = useI18n()
const dex = useShlagedexStore()
const stats = useStatsStore()
const playtime = usePlaytimeStore()
const calendar = useLoginCalendarStore()
const achievements = useAchievementsStore()
const battleStats = useBattleStatsStore()
const casino = useCasinoStore()
const pcGames = usePcGamesStore()
const progress = useZoneProgressStore()
const { fmt } = useNumberFormat()
const k = 'components.stats.Summary'

const shinies = computed(() => dex.shlagemons.filter(m => m.isShiny || m.ultraUnlocked).length)
const wins = computed(() => achievements.counters.wins)

const title = computed(() => {
  const { noun, mood } = trainerTitle({
    wagered: casino.totalWagered,
    invested: stats.bourse.invested,
    breedings: achievements.counters.tallies.breed ?? 0,
    gameWins: achievements.counters.minigameWins + Object.values(pcGames.wins).reduce((s, n) => s + (n ?? 0), 0),
    shinies: shinies.value,
    clicks: stats.clicks,
    fights: wins.value,
    hours: stats.hours,
  })
  return t(`${k}.title`, {
    noun: t(`${k}.noun.${noun}`),
    mood: t(`${k}.mood.${mood}`),
  })
})

const subtitle = computed(() => {
  const played = t(`${k}.played`, {
    time: formatPlaytime(playtime.seconds),
  })
  const at = stats.dexDone?.at
  return at
    ? `${played} · ${t(`${k}.completed`, {
      date: new Date(at).toLocaleDateString(locale.value, { day: 'numeric', month: 'short' }),
    })}`
    : played
})

const chips = computed(() => [
  t(`${k}.species`, { n: dex.shlagemons.length }),
  t(`${k}.shiny`, { n: shinies.value }),
  t(`${k}.kings`, { n: Object.values(progress.kingsDefeated).filter(Boolean).length }),
])

const tiles = computed(() => {
  const total = wins.value + battleStats.losses
  const gap = Math.round(Object.values(stats.luck).reduce((s, l) => s + (l
    ? l.caught - l.expected
    : 0), 0))
  return [
    {
      label: t(`${k}.wins`),
      value: fmt(wins.value),
      sub: total
        ? t(`${k}.winRate`, {
            n: Math.round((wins.value / total) * 100),
          })
        : undefined,
    },
    {
      label: t(`${k}.fortune`),
      value: fmt(stats.dollarsEarned),
    },
    {
      label: t(`${k}.luck`),
      value: `${gap > 0
        ? '+'
        : ''}${fmt(gap)}`,
      sub: t(`${k}.luckSub`),
    },
    {
      label: t(`${k}.streak`),
      value: t(`${k}.days`, { n: calendar.streak }),
      sub: t(`${k}.record`, { n: calendar.bestStreak }),
    },
  ]
})

const activity = computed(() => lastDays(stats.days, 30, Date.now(), dayKey)
  .map(d => ({ value: d.sec, tip: `${d.d} : ${formatPlaytime(d.sec)}` })))

const highlights = computed(() => {
  const bestBase = allShlagemons.find(b => b.id === stats.bestHitMon)
  const buddy = podium(dex.shlagemons, m => m.record?.mainSec ?? 0, 1)[0]
  return [
    {
      label: t(`${k}.hit`),
      value: bestBase
        ? `${fmt(stats.bestHit)} · ${t(bestBase.name)}`
        : '–',
    },
    {
      label: t(`${k}.bestStreak`),
      value: fmt(stats.bestStreak),
    },
    {
      label: t(`${k}.bestSale`),
      value: stats.bourse.best
        ? `+${fmt(stats.bourse.best)}`
        : '–',
    },
    {
      label: t(`${k}.drought`),
      value: fmt(stats.longestDrought),
    },
    {
      label: t(`${k}.buddy`),
      value: buddy
        ? `${t(buddy.item.base.name)} · ${formatPlaytime(buddy.value)}`
        : '–',
    },
  ]
})
</script>

<template>
  <div class="flex flex-col gap-2.5">
    <div class="flex items-center gap-3 border border-brand-500 rounded-lg bg-brand-500/10 p-3" data-test="trainer-card">
      <span v-if="dex.activeShlagemon" class="block h-16 w-16 shrink-0">
        <ShlagemonImage :id="dex.activeShlagemon.base.id" :alt="t(dex.activeShlagemon.base.name)" :shiny="dex.activeShlagemon.isShiny" class="object-contain" />
      </span>
      <div class="min-w-0">
        <div class="text-xs opacity-60">
          {{ t(`${k}.card`) }}
        </div>
        <div class="text-lg font-extrabold leading-tight">
          {{ title }}
        </div>
        <div class="text-xs">
          {{ subtitle }}
        </div>
        <div class="mt-1.5 flex flex-wrap gap-1.5">
          <span v-for="chip in chips" :key="chip" class="border border-gray-300 rounded-full bg-white px-2 text-[11px] dark:border-gray-700 dark:bg-gray-900">{{ chip }}</span>
        </div>
      </div>
    </div>
    <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <StatsTile v-for="tile in tiles" :key="tile.label" v-bind="tile" />
    </div>
    <div class="grid gap-2.5 md:grid-cols-2">
      <StatsCard :title="t(`${k}.activity`)" :note="t(`${k}.activityNote`)">
        <StatsColumns :items="activity" :axis="[t(`${k}.monthAgo`), t(`${k}.today`)]" />
      </StatsCard>
      <StatsCard :title="t(`${k}.highlights`)">
        <StatsLines :rows="highlights" />
      </StatsCard>
    </div>
  </div>
</template>
