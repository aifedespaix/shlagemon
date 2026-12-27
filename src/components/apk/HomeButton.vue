<script setup lang="ts">
import { downloadSaveFile } from '~/utils/downloadSaveFile'
import { isNativeApp } from '~/utils/nativeApp'
import { collectSave, exportSaveWithProgress } from '~/utils/save-code'

/**
 * Menu principal : dans le navigateur, propose de télécharger l'APK Android ;
 * dans l'appli, signale qu'une nouvelle APK est devenue nécessaire.
 * Reste invisible tant qu'aucune APK n'est publiée, et sur iPhone / iPad.
 */
const { t } = useI18n()
const { release, updateAvailable, check } = useApkRelease()

const open = ref(false)
const hasSave = ref(false)

onMounted(() => {
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  if (ios)
    return
  hasSave.value = 'shlagedex' in collectSave()
  if (!isNativeApp)
    void check()
})

const visible = computed(() => !!release.value && (!isNativeApp || updateAvailable.value))
const size = computed(() => release.value?.size
  ? t('components.apk.HomeButton.size', {
      size: Math.round(release.value.size / 1024 / 1024),
    })
  : '')

/** Génération de la sauvegarde : `null` tant qu'elle n'est pas lancée, puis de 0 à 100. */
const percent = ref<number | null>(null)
const saveCode = ref('')
const failed = ref(false)

async function prepareSave() {
  failed.value = false
  saveCode.value = ''
  try {
    saveCode.value = await exportSaveWithProgress(collectSave(), ratio => percent.value = Math.round(ratio * 100))
  }
  catch {
    failed.value = true
    percent.value = null
  }
}

// La partie avance entre deux ouvertures : on régénère à chaque fois.
watch(open, () => {
  percent.value = null
  saveCode.value = ''
  failed.value = false
})
</script>

<template>
  <UiButton v-if="visible" variant="tonal" tone="brand" block class="min-h-11 gap-2" @click="open = true">
    <span class="i-carbon-mobile-download" aria-hidden="true" />
    {{ t(isNativeApp ? 'components.apk.HomeButton.update' : 'components.apk.HomeButton.download') }}
  </UiButton>

  <UiModal v-model="open" :title="t(isNativeApp ? 'components.apk.HomeButton.update' : 'components.apk.HomeButton.title')">
    <div class="flex flex-col gap-4 p-1 text-sm text-gray-600 dark:text-gray-300">
      <p v-if="isNativeApp">
        {{ t('components.apk.HomeButton.updateHelp') }}
      </p>
      <template v-else>
        <p>{{ t('components.apk.HomeButton.intro') }}</p>
        <ol class="list-decimal pl-5 space-y-2">
          <li v-if="hasSave">
            {{ t('components.apk.HomeButton.stepSave') }}
            <div class="mt-2" aria-live="polite">
              <UiButton v-if="saveCode" variant="outline" tone="brand" block class="min-h-11 gap-2" @click="downloadSaveFile(saveCode)">
                <span class="i-carbon-document-download" aria-hidden="true" />
                {{ t('components.apk.HomeButton.saveFile') }}
              </UiButton>
              <div v-else-if="percent !== null">
                <div
                  class="h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"
                  role="progressbar"
                  :aria-label="t('components.apk.HomeButton.preparing')"
                  aria-valuemin="0"
                  aria-valuemax="100"
                  :aria-valuenow="percent"
                >
                  <div class="h-full rounded-full bg-brand-600 transition-[width] duration-200 dark:bg-brand-400" :style="{ width: `${percent}%` }" />
                </div>
                <p class="mt-1 text-xs tabular-nums">
                  {{ t('components.apk.HomeButton.preparing') }} {{ percent }} %
                </p>
              </div>
              <UiButton v-else variant="outline" tone="neutral" block class="min-h-11 gap-2" @click="prepareSave">
                <span class="i-carbon-export" aria-hidden="true" />
                {{ t('components.apk.HomeButton.prepare') }}
              </UiButton>
              <p v-if="failed" class="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">
                {{ t('components.apk.HomeButton.failed') }}
              </p>
            </div>
          </li>
          <li>{{ t('components.apk.HomeButton.stepDownload') }}</li>
          <li>{{ t('components.apk.HomeButton.stepInstall') }}</li>
          <li v-if="hasSave">
            {{ t('components.apk.HomeButton.stepImport') }}
          </li>
        </ol>
      </template>
      <a
        v-if="release"
        :href="release.url"
        target="_blank"
        rel="noopener"
        class="min-h-12 flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-base text-white font-bold outline-none focus-visible:ring-2 focus-visible:ring-brand-300"
      >
        <span class="i-carbon-download" aria-hidden="true" />
        {{ t('components.apk.HomeButton.file') }}<span v-if="size" class="text-xs font-normal opacity-85">{{ size }}</span>
      </a>
    </div>
  </UiModal>
</template>
