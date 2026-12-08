<script setup lang="ts">
import { getZoneTrack } from '~/data/music'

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

/**
 * Starts playing the current zone's music if music is enabled and nothing is playing.
 */
function initializeAudio(): void {
  const audio = useAudioStore()
  const zone = useZoneStore()
  if (!audio.isMusicEnabled || audio.currentMusic)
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
    <div
      v-if="drunk.vignetteOpacity.value > 0"
      class="pointer-events-none absolute inset-0 z-50 transition-opacity duration-1000"
      :style="{ opacity: drunk.vignetteOpacity.value, background: 'radial-gradient(ellipse at center, transparent 45%, rgb(217 119 6 / 0.55) 100%)' }"
      aria-hidden="true"
    />
    <LayoutHeader />
    <LayoutGameGrid class="flex-1" />
    <LayoutMobileMenu />
    <UpdateSnackbar />
    <Loader v-if="!app.isReady" />
  </div>
</template>
