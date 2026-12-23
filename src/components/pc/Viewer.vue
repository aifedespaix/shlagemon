<script setup lang="ts">
import { usePcDialogs, usePcShell, usePcWindow } from '~/composables/usePcShell'
import { pcDocument, pcDocumentKey } from '~/data/pc/documents'
import { usePcFilesStore } from '~/stores/pcFiles'
import { pixelsToDataUrl } from '~/utils/pcImage'

/** Picture viewer: shows an image, sets it as the wallpaper, opens a drawing in Paint. */
const props = defineProps<{
  file: string
}>()

const { t } = useI18n()
const files = usePcFilesStore()
const dialogs = usePcDialogs()
const shell = usePcShell()
const win = usePcWindow()

const node = computed(() => files.get(props.file))
const found = computed(() => pcDocument(props.file))
const src = computed(() => files.assetSrc(props.file) ?? pixelsToDataUrl(node.value?.pixels ?? ''))
const isWallpaper = computed(() => files.wallpaper === props.file)
watchEffect(() => win.setTitle(node.value?.name ?? ''))

function setWallpaper() {
  files.setWallpaper(props.file)
  dialogs.toast(t('composables.usePcFileActions.wallpaperSet'))
}
const pcApps = usePcAppsStore()
</script>

<template>
  <div v-if="found?.kind === 'text'" class="tiny-scrollbar min-h-0 flex-1 overflow-y-auto bg-amber-50 p-3 text-gray-900 dark:bg-gray-900 dark:text-gray-100">
    <p class="whitespace-pre-wrap text-sm leading-relaxed font-mono">
      {{ t(pcDocumentKey(found, 'text')) }}
    </p>
  </div>
  <PcPhoto v-else-if="found?.photo" :entry="found" />
  <div v-else class="min-h-0 flex flex-1 flex-col bg-white dark:bg-gray-800">
    <div class="flex flex-wrap items-center gap-1 border-b border-gray-200 p-1.5 dark:border-gray-700">
      <UiButton variant="tonal" tone="brand" size="sm" native-type="button" :disabled="isWallpaper" @click="setWallpaper">
        <span class="i-carbon:image" aria-hidden="true" />
        {{ isWallpaper ? t('components.pc.Viewer.current') : t('composables.usePcFileActions.wallpaper') }}
      </UiButton>
      <UiButton v-if="!files.isAsset(file) && pcApps.isOpen('paint')" variant="ghost" tone="neutral" size="sm" native-type="button" @click="shell.openPaint({ file })">
        <span class="i-carbon:paint-brush" aria-hidden="true" />
        {{ t('composables.usePcFileActions.editPaint') }}
      </UiButton>
    </div>
    <div class="min-h-0 flex flex-1 items-center justify-center bg-gray-100 p-2 dark:bg-gray-900">
      <img v-if="src" :src="src" :alt="node?.name ?? ''" class="[image-rendering:pixelated] max-h-full max-w-full object-contain">
    </div>
  </div>
</template>
