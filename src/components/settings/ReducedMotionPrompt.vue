<script setup lang="ts">
/**
 * Au démarrage, si le système demande de réduire les animations et que le
 * joueur n'a jamais tranché, on le lui dit et on lui laisse le choix. Posée une
 * seule fois ; le réglage reste dans Paramètres > Affichage.
 */
const { t } = useI18n()
const accessibility = useAccessibilityStore()
const system = usePreferredReducedMotion()
const mounted = useMounted()

const open = computed({
  get: () => mounted.value
    && !accessibility.reduceMotionAsked
    && accessibility.reduceMotionOverride === null
    && system.value === 'reduce',
  set: (value: boolean) => {
    // Fermer sans choisir = on continue de suivre le système, sans reposer la question.
    if (!value)
      accessibility.reduceMotionAsked = true
  },
})

function enableAnimations() {
  accessibility.setReduceMotionOverride(false)
  accessibility.reduceMotionAsked = true
}
</script>

<template>
  <UiModal v-model="open" guard-taps :title="t('components.settings.ReducedMotionPrompt.title')" size="sm">
    <div class="flex flex-col gap-3">
      <p class="text-sm">
        {{ t('components.settings.ReducedMotionPrompt.text') }}
      </p>
      <p class="text-xs text-gray-500 dark:text-gray-400">
        {{ t('components.settings.ReducedMotionPrompt.hint') }}
      </p>
      <UiButton class="min-h-11" variant="plain" native-type="button" @click="enableAnimations">
        {{ t('components.settings.ReducedMotionPrompt.enable') }}
      </UiButton>
      <UiButton class="min-h-11" variant="outline" native-type="button" @click="open = false">
        {{ t('components.settings.ReducedMotionPrompt.keep') }}
      </UiButton>
    </div>
  </UiModal>
</template>
