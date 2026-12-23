<script setup lang="ts">
/** Équivalent de `UpdateRow` dans l'appli Android : les mises à jour sont de nouvelles APK. */
const { t } = useI18n()
const { release, status, updateAvailable, check } = useApkRelease()
const version = __APK_VERSION__

const message = computed(() => {
  if (status.value === 'checking')
    return t('components.settings.ApkUpdateRow.checking')
  if (status.value === 'error')
    return t('components.settings.ApkUpdateRow.error')
  if (updateAvailable.value)
    return t('components.settings.ApkUpdateRow.available', { version: release.value!.version })
  return t(status.value === 'done'
    ? 'components.settings.ApkUpdateRow.upToDate'
    : 'components.settings.ApkUpdateRow.idle')
})

function download() {
  // Ouvert hors de l'appli : c'est le navigateur qui télécharge et installe.
  window.open(release.value!.url, '_blank')
}
</script>

<template>
  <div class="min-h-14 flex flex-wrap items-center justify-between gap-3 px-3 py-2">
    <div class="min-w-0 flex-1" role="status" aria-live="polite">
      <p class="text-sm font-medium">
        {{ t('components.settings.ApkUpdateRow.label', { version }) }}
      </p>
      <p class="text-xs text-gray-500 dark:text-gray-400">
        {{ message }}
      </p>
    </div>
    <UiButton v-if="updateAvailable" variant="plain" tone="brand" @click="download">
      {{ t('components.settings.ApkUpdateRow.download') }}
    </UiButton>
    <UiButton v-else variant="tonal" tone="neutral" :loading="status === 'checking'" :disabled="status === 'checking'" @click="check(true)">
      {{ t('components.settings.ApkUpdateRow.check') }}
    </UiButton>
  </div>
</template>
