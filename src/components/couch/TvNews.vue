<script setup lang="ts">
import { tvHeadlines } from '~/utils/tvNews'

/** Bandeau d'infos sous la télé : il change quand on zappe (`index`) ou au toucher. */
const props = defineProps<{ index: number }>()
const { t } = useI18n()
const achievements = useAchievementsStore()
const progress = useZoneProgressStore()
const player = usePlayerStore()
const anomaly = useAnomalyStore()

const facts = computed(() => ({
  kings: Object.values(progress.kingsDefeated).filter(Boolean).length,
  captures: achievements.counters.captures,
  shiny: achievements.counters.shiny,
  burnouts: achievements.counters.tallies.burnout ?? 0,
  casinoLosses: achievements.counters.tallies.casinoloss ?? 0,
  fleeing: achievements.counters.tallies.coward ?? 0,
  badges: Object.values(player.arenaBadges).filter(Boolean).length,
  anomaly: anomaly.active,
  bossDefeated: anomaly.bossDefeated,
}))

const headlines = computed(() => tvHeadlines(facts.value))
const skipped = ref(0)
const current = computed(() => headlines.value[(props.index + skipped.value) % headlines.value.length])
</script>

<template>
  <button
    type="button"
    class="flex shrink-0 items-stretch overflow-hidden rounded-lg bg-gray-900 text-left text-xs text-white"
    @click="skipped++"
  >
    <span class="flex items-center bg-red-600 px-2 font-extrabold uppercase">{{ t('components.couch.TvNews.title') }}</span>
    <span class="flex-1 px-2 py-1.5 leading-snug" role="status" aria-live="polite">{{ t(`components.couch.TvNews.${current}`, { ...facts }) }}</span>
  </button>
</template>
