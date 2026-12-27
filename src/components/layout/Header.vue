<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/**
 * Barre du haut. Téléphone : la ball en main (qui sert de logo), les favoris,
 * le virus s'il y en a un, puis « ⋯ ». Grand écran : le logo, les favoris,
 * puis les actions (ball, virus, « ⋯ », plein écran).
 */
const croa = useSpaceCroaStore()
croa.releaseHolders()
useResistanceStore().releaseBelt()
if (!import.meta.env.SSR)
  useReleaseLostShlagemons()

const layout = useLayoutStore()
const anomaly = useAnomalyStore()
const pwaEnv = usePwaEnvironmentStore()
const { t } = useI18n()

/** Même seuil que la barre du bas. */
const isPc = useMediaQuery('(min-width: 768px)')
/** Assez large pour les six favoris sur une rangée et le nom de la ball. */
const isRoomy = useMediaQuery('(min-width: 1200px)')
</script>

<template>
  <header
    id="main-header"
    class="relative z-50 h-12 min-h-12 flex select-none items-center gap-1 border-b border-gray-200/70 bg-gray-50/80 px-1 backdrop-blur transition-colors md:h-11 md:min-h-11 md:gap-2 dark:border-gray-800 dark:bg-gray-900/90 md:px-3"
    role="banner"
    :tabindex="-1"
    :aria-label="t('components.layout.Header.ariaLabel')"
  >
    <img
      v-if="isPc"
      src="/logo.webp"
      :alt="t('components.layout.Header.logoAlt')"
      class="h-7 w-auto shrink-0 select-none"
      draggable="false"
    >
    <HeaderBallButton v-else-if="layout.showInfos" variant="logo" />

    <template v-if="layout.showInfos">
      <HeaderWallet :row="isRoomy" />
      <span v-if="isRoomy" class="flex-1" />
    </template>
    <span v-else class="flex-1" />

    <nav class="flex shrink-0 items-center gap-1" :aria-label="t('components.layout.Header.actionsLabel')">
      <HeaderBallButton v-if="isPc && layout.showInfos" variant="action" :named="isRoomy" />
      <!-- Aide de l'anomalie : règles, objectif et cinématique -->
      <AnomalyHelp v-if="anomaly.active" :count="isPc" />
      <FinaleWatcher v-if="anomaly.bossDefeated" />
      <HeaderMenu :hide-fullscreen="isPc" />
      <UiFullscreenToggle v-if="isPc && !pwaEnv.isTwa" />
    </nav>
  </header>
</template>
