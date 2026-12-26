<script setup lang="ts">
/**
 * L'adresse `?cinematique=fin` montre la cinématique finale sans avoir fini le
 * jeu, en relecture : la sauvegarde ne change pas. Elle part d'un bouton, sans
 * quoi le navigateur bloque le son.
 */
const { t } = useI18n()
const step = ref<'ready' | 'playing' | null>(null)

// Lue après le montage : le prérendu ignore l'adresse.
onMounted(() => {
  if (new URLSearchParams(window.location.search).get('cinematique') === 'fin')
    step.value = 'ready'
})
</script>

<template>
  <FinaleCinematic v-if="step === 'playing'" replay @done="step = null" />
  <Teleport v-else-if="step === 'ready'" to="body">
    <div class="fixed inset-0 z-200 flex flex-col items-center justify-center gap-4 bg-black/90 p-4">
      <UiButton variant="plain" @click="step = 'playing'">
        {{ t('components.anomaly.Help.ending') }}
      </UiButton>
      <UiButton variant="ghost" class="text-white!" @click="step = null">
        {{ t('components.finale.Cinematic.quit') }}
      </UiButton>
    </div>
  </Teleport>
</template>
