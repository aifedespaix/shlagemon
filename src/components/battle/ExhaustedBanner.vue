<script setup lang="ts">
import { villageWithPoi } from '~/utils/notificationActions'

/**
 * Bandeau « à bout de souffle » : le principal est épuisé et personne ne peut le
 * remplacer. Il combat quand même (dégâts ÷10) ; l'auberge le remet sur pied.
 */
const dex = useShlagedexStore()
const fatigue = useFatigueStore()
const { t } = useI18n()

const show = computed(() => !!dex.activeShlagemon && fatigue.exhausted(dex.activeShlagemon))

function goToInn() {
  const village = villageWithPoi('restHome')
  if (village)
    useKingShortcutStore().goTo(village.id)
}
</script>

<template>
  <div
    v-if="show"
    class="mb-1 flex items-center gap-2 border border-red-600/60 rounded-lg bg-red-600/10 px-2 py-1 text-xs text-red-800 dark:border-red-400/60 dark:bg-red-400/10 dark:text-red-200"
    role="status"
  >
    <span class="i-mdi:sleep-off h-4 w-4 shrink-0" aria-hidden="true" />
    <span class="min-w-0 flex-1">{{ t('components.battle.ExhaustedBanner.text', { name: t(dex.activeShlagemon!.base.name) }) }}</span>
    <UiButton size="xs" variant="outline" @click="goToInn">
      {{ t('components.battle.ExhaustedBanner.inn') }}
    </UiButton>
  </div>
</template>
