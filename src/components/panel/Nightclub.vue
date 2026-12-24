<script setup lang="ts">
/**
 * « Le Schlagumba » : la boîte de nuit de Cassos Land. Trois temps : choisir son
 * morceau au bord de la piste, danser, puis toucher ses récompenses.
 */
import type { ClubReward } from '~/stores/nightclub'
import type { ClubSummary } from '~/utils/rhythm'
import { getClubTrack } from '~/data/nightclub/tracks'

const panel = useMainPanelStore()
const club = useNightclubStore()
const audio = useAudioStore()
const bar = useBarStore()
const { reshuffle } = useClubCrowd()
const { t } = useI18n()

const step = ref<'lobby' | 'dance' | 'results'>('lobby')
const result = ref<{ summary: ClubSummary, reward: ClubReward } | null>(null)
const track = computed(() => getClubTrack(club.trackId))
/** Ivresse au lancement de la danse ou pendant : la plus forte compte. */
let drunkPeak = 0
watch(() => bar.drunkLevel, (level) => {
  if (step.value === 'dance')
    drunkPeak = Math.max(drunkPeak, level)
})

// Nouveau disque, nouvelle piste : les danseurs changent avec lui.
watch(() => club.trackId, reshuffle)

function dance() {
  reshuffle()
  drunkPeak = bar.drunkLevel
  step.value = 'dance'
}

function done(summary: ClubSummary) {
  result.value = {
    summary,
    reward: club.finish(track.value, club.level, summary, drunkPeak),
  }
  step.value = 'results'
}

useVillageExitGuard(() => step.value === 'dance'
  ? {
      title: t('components.panel.Nightclub.leaveTitle'),
      text: t('components.panel.Nightclub.leaveText'),
      stayLabel: t('components.panel.Nightclub.stay'),
      confirmLabel: t('components.panel.Nightclub.leave'),
    }
  : null)

// La boîte a sa propre musique : celle du village se tait le temps de la visite.
onMounted(() => {
  reshuffle()
  audio.pauseMusic()
})
onBeforeUnmount(() => audio.resumeMusic())
</script>

<template>
  <LayoutTitledPanel :title="t('components.panel.Nightclub.title')" village @exit="panel.showVillage()">
    <NightclubGame
      v-if="step === 'dance'"
      :track="track"
      :level="club.level"
      class="min-h-0 flex-1"
      @done="done"
      @quit="step = 'lobby'"
    />
    <NightclubResults
      v-else-if="step === 'results' && result"
      :track="track"
      :summary="result.summary"
      :reward="result.reward"
      class="min-h-0 flex-1"
      @again="dance"
      @back="step = 'lobby'"
    />
    <NightclubLobby v-else class="min-h-0 flex-1" @dance="dance" />
  </LayoutTitledPanel>
</template>
