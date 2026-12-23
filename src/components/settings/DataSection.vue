<script setup lang="ts">
import { toast } from '~/modules/toast'
import { shareSaveFile } from '~/utils/native-share'
import { applySave, collectSave, exportSave, importSave } from '~/utils/save-code'
import SettingsGroup from './SettingsGroup.vue'

const { t } = useI18n()
/** Android ne connaît pas l'extension `.shlag` : un filtre griserait le fichier. */
const isNativeApp = __NATIVE_APP__
const save = useSaveStore()
const playtime = usePlaytimeStore()
const { formatDuration } = useFormatDuration()

const exportCode = ref('')
const importCode = ref('')
const showImport = ref(false)
const generating = ref(false)
const loading = ref(false)
const confirmingDelete = ref(false)
const fileInput = ref<HTMLInputElement>()
const { copy, copied } = useClipboard({ copiedDuring: 1500 })

/** Lets the UI paint a loader before the (synchronous) heavy work starts. */
async function paint() {
  await nextTick()
  await new Promise<void>(resolve => useTimeoutFn(resolve, 0))
}

async function generateExport() {
  generating.value = true
  await paint()
  exportCode.value = exportSave(collectSave())
  generating.value = false
}

async function copyExport() {
  if (!exportCode.value)
    await generateExport()
  await copy(exportCode.value)
  toast.success(t('components.settings.DataSection.copied'), { category: 'system', level: 0, pop: true })
}

async function downloadExport() {
  if (!exportCode.value)
    await generateExport()
  // Le WebView Android ne sait pas télécharger un blob : on passe par la feuille de partage.
  if (__NATIVE_APP__) {
    await shareSaveFile(exportCode.value).catch(() => {})
    return
  }
  const blob = new Blob([exportCode.value], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'shlagemon-save.shlag'
  link.click()
  URL.revokeObjectURL(url)
}

async function loadImport() {
  loading.value = true
  await paint()
  const data = importSave(importCode.value)
  if (!data) {
    toast.error(t('components.settings.DataSection.invalid'), { category: 'system', level: 1, pop: true })
    loading.value = false
    return
  }
  applySave(data)
  toast.success(t('components.settings.DataSection.loaded'), { category: 'system', level: 0, pop: true })
  window.location.reload()
}

function loadFromFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file)
    return
  file.text().then((text) => {
    importCode.value = text.trim()
    showImport.value = true
  })
}

function removeSave() {
  save.clearPersisted()
  save.reset()
  window.location.reload()
}

const rowClass = 'min-h-14 flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left outline-none transition-colors disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-brand-500 dark:focus-visible:ring-brand-300 hover:bg-gray-100 dark:hover:bg-white/5'
const fieldClass = 'w-full rounded-xl border border-gray-300 bg-white p-3 text-xs font-mono outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-gray-700 dark:bg-gray-900'
</script>

<template>
  <div class="flex flex-col gap-5">
    <p class="flex items-center gap-2 px-1 text-sm text-gray-600 dark:text-gray-300">
      <span class="i-carbon-time shrink-0" aria-hidden="true" />
      {{ t('components.settings.DataSection.playtime', { time: formatDuration(playtime.seconds) }) }}
    </p>

    <SettingsGroup :title="t('components.settings.DataSection.export')">
      <p class="px-3 pt-2 text-xs text-gray-500 dark:text-gray-400">
        {{ t('components.settings.DataSection.exportDesc') }}
      </p>
      <template v-if="exportCode">
        <div class="px-3 pt-1">
          <label for="settings-export" class="sr-only">{{ t('components.settings.DataSection.exportLabel') }}</label>
          <textarea
            id="settings-export"
            :value="exportCode"
            readonly
            rows="3"
            :class="fieldClass"
            @focus="($event.target as HTMLTextAreaElement).select()"
          />
        </div>
        <button type="button" :class="rowClass" @click="copyExport">
          <span :class="copied ? 'i-carbon-checkmark text-brand-ink' : 'i-carbon-copy'" aria-hidden="true" />
          <span class="flex-1 text-sm font-medium">
            {{ copied ? t('components.settings.DataSection.copied') : t('components.settings.DataSection.copy') }}
          </span>
        </button>
        <button type="button" :class="rowClass" @click="downloadExport">
          <span class="i-carbon-download" aria-hidden="true" />
          <span class="flex-1 text-sm font-medium">{{ t('components.settings.DataSection.download') }}</span>
        </button>
        <button type="button" :class="rowClass" :disabled="generating" @click="generateExport">
          <UiLoader v-if="generating" size="xs" />
          <span v-else class="i-carbon-refresh" aria-hidden="true" />
          <span class="flex-1 text-sm font-medium">{{ t('components.settings.DataSection.regenerate') }}</span>
        </button>
      </template>
      <button v-else type="button" :class="rowClass" :disabled="generating" @click="generateExport">
        <UiLoader v-if="generating" size="xs" />
        <span v-else class="i-carbon-export" aria-hidden="true" />
        <span class="flex-1 text-sm font-medium">{{ t('components.settings.DataSection.generate') }}</span>
      </button>
    </SettingsGroup>

    <SettingsGroup :title="t('components.settings.DataSection.import')">
      <p class="px-3 pt-2 text-xs text-gray-500 dark:text-gray-400">
        {{ t('components.settings.DataSection.importDesc') }}
      </p>
      <div v-if="showImport" class="px-3 pt-1">
        <label for="settings-import" class="sr-only">{{ t('components.settings.DataSection.importLabel') }}</label>
        <textarea
          id="settings-import"
          v-model="importCode"
          rows="3"
          :placeholder="t('components.settings.DataSection.importPlaceholder')"
          :class="fieldClass"
        />
      </div>
      <button type="button" :class="rowClass" @click="fileInput?.click()">
        <span class="i-carbon-folder-open" aria-hidden="true" />
        <span class="flex-1 text-sm font-medium">{{ t('components.settings.DataSection.loadFile') }}</span>
      </button>
      <button v-if="!showImport" type="button" :class="rowClass" @click="showImport = true">
        <span class="i-carbon-paste" aria-hidden="true" />
        <span class="flex-1 text-sm font-medium">{{ t('components.settings.DataSection.pasteCode') }}</span>
      </button>
      <button v-else type="button" :class="rowClass" :disabled="loading || !importCode.trim()" @click="loadImport">
        <UiLoader v-if="loading" size="xs" />
        <span v-else class="i-carbon-upload" aria-hidden="true" />
        <span class="flex-1 text-sm font-medium">{{ t('components.settings.DataSection.load') }}</span>
      </button>
      <input
        ref="fileInput"
        type="file"
        :accept="isNativeApp ? undefined : '.shlag'"
        class="hidden"
        :aria-label="t('components.settings.DataSection.loadFile')"
        @change="loadFromFile"
      >
    </SettingsGroup>

    <SettingsGroup :title="t('components.settings.DataSection.danger')">
      <button
        v-if="!confirmingDelete"
        type="button"
        :class="rowClass"
        class="text-red-600 dark:text-red-400"
        @click="confirmingDelete = true"
      >
        <span class="i-carbon-trash-can" aria-hidden="true" />
        <span class="min-w-0 flex flex-1 flex-col">
          <span class="text-sm font-medium">{{ t('components.settings.DataSection.remove') }}</span>
          <span class="text-xs text-gray-500 dark:text-gray-400">{{ t('components.settings.DataSection.removeDesc') }}</span>
        </span>
      </button>
      <div v-else role="alertdialog" aria-labelledby="settings-delete-title" class="flex flex-col gap-3 rounded-xl p-3">
        <p id="settings-delete-title" class="text-sm text-red-600 font-medium dark:text-red-400">
          {{ t('components.settings.DataSection.removeConfirm') }}
        </p>
        <div class="flex flex-wrap gap-2">
          <UiButton variant="outline" class="min-h-11 flex-1" @click="confirmingDelete = false">
            {{ t('components.settings.DataSection.cancel') }}
          </UiButton>
          <UiButton type="danger" class="min-h-11 flex-1 gap-2" @click="removeSave">
            <span class="i-carbon-trash-can" aria-hidden="true" />
            {{ t('components.settings.DataSection.removeNow') }}
          </UiButton>
        </div>
      </div>
    </SettingsGroup>
  </div>
</template>
