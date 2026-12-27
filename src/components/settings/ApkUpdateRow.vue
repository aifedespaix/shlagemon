<script setup lang="ts">
/** Cas rare : le jeu a besoin d'une nouvelle APK (le reste se met à jour tout seul). */
const { t } = useI18n()
const { release } = useApkRelease()

function download() {
  // Ouvert hors de l'appli : c'est le navigateur qui télécharge et installe.
  window.open(release.value!.url, '_blank')
}
</script>

<template>
  <div v-if="release" class="min-h-14 flex flex-wrap items-center justify-between gap-3 px-3 py-2">
    <p class="min-w-0 flex-1 text-sm">
      {{ t('components.settings.ApkUpdateRow.required') }}
    </p>
    <UiButton variant="plain" tone="brand" @click="download">
      {{ t('components.settings.ApkUpdateRow.download') }}
    </UiButton>
  </div>
</template>
