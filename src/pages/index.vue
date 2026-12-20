<script setup lang="ts">
import { getZoneTrack, isHomeTrack } from '~/data/music'

const { t } = useI18n()
usePageHead({
  title: () => t('pages.index.title'),
  description: () => t('pages.index.description'),
})
const app = useAppStore()
useEggStore()
useDojoStore()
useBreedingStore()
const drunk = useDrunkEffect()
const backNavigation = useBackNavigation()

/**
 * Starts playing the current zone's music if music is enabled and nothing is playing.
 */
function initializeAudio(): void {
  const audio = useAudioStore()
  const zone = useZoneStore()
  if (!audio.isMusicEnabled || (audio.currentMusic && !isHomeTrack(audio.currentTrack())))
    return

  const track = getZoneTrack(zone.current.id, zone.current.type)
  if (track)
    audio.fadeToMusic(track)
}

/**
 * Synchronizes the badge box with the player's earned badges.
 */
function hydrateBadgeBox(): void {
  const badgeBox = useBadgeBoxStore()
  badgeBox.syncWithPlayerBadges()
}

onMounted(() => {
  initializeAudio()
  hydrateBadgeBox()
})
</script>

<template>
  <div
    id="game"
    class="relative h-full flex flex-col animate-fade-in select-none overflow-hidden"
    :class="drunk.rootClass.value"
    :style="drunk.rootStyle.value"
  >
    <LayoutDrunkOverlay v-bind="drunk.overlay.value" />
    <AnomalyAmbient />
    <LayoutHeader />
    <LayoutGameGrid class="flex-1" />
    <LayoutMobileMenu />
    <UpdateSnackbar />
    <LayoutQuitConfirm @confirm="backNavigation.leave" />
    <Loader v-if="!app.isReady" />
  </div>
</template>
