<script setup lang="ts">
import { collectSave, exportSave } from '~/utils/save-code'

/**
 * Menu principal : dans le navigateur, propose de télécharger l'APK Android ;
 * dans l'appli, signale qu'une APK plus récente existe.
 * Reste invisible tant qu'aucune APK n'est publiée, et sur iPhone / iPad.
 */
const { t } = useI18n()
const { release, updateAvailable, check } = useApkRelease()
const { copy, copied } = useClipboard({ copiedDuring: 2000, legacy: true })

const isNativeApp = __NATIVE_APP__
const open = ref(false)
const hasSave = ref(false)

onMounted(() => {
  const ios = /iPhone|iPad|iPod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  if (ios)
    return
  hasSave.value = 'shlagedex' in collectSave()
  void check()
})

const visible = computed(() => !!release.value && (!isNativeApp || updateAvailable.value))
const size = computed(() => release.value?.size
  ? t('components.apk.HomeButton.size', {
      size: Math.round(release.value.size / 1024 / 1024),
    })
  : '')

async function copySave() {
  const save = collectSave()
  await copy(exportSave(save))
}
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
            <UiButton variant="outline" tone="neutral" class="mt-1 min-h-11 gap-2" @click="copySave">
              <span :class="copied ? 'i-carbon-checkmark' : 'i-carbon-copy'" aria-hidden="true" />
              {{ t(copied ? 'components.apk.HomeButton.copied' : 'components.apk.HomeButton.copy') }}
            </UiButton>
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
