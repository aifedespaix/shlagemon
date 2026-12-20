<script setup lang="ts">
import { usePcDialogs, usePcShell, usePcWindow } from '~/composables/usePcShell'
import { usePcFilesStore } from '~/stores/pcFiles'
import { PC_LIMITS, withExtension } from '~/utils/pcFiles'

/**
 * Notepad: writes and saves .txt files in the virtual disk. A new document is
 * saved in `parent` (Documents by default) the first time.
 */
const props = defineProps<{
  /** Text file to open. */
  file?: string
  /** Folder of a new document. */
  parent?: string
}>()

const { t } = useI18n()
const files = usePcFilesStore()
const dialogs = usePcDialogs()
const shell = usePcShell()
const win = usePcWindow()

const fileId = ref<string | null>(props.file ?? null)
const node = computed(() => fileId.value
  ? files.get(fileId.value)
  : undefined)
const text = ref(node.value?.text ?? '')
const saved = ref(text.value)
const dirty = computed(() => text.value !== saved.value)
const area = ref<HTMLTextAreaElement | null>(null)

const title = computed(() => node.value?.name ?? t('components.pc.Notepad.untitled'))
watchEffect(() => win.setTitle(title.value))
watchEffect(() => win.setDirty(dirty.value))

win.beforeClose(async () => {
  if (!dirty.value)
    return true
  return dialogs.confirm({
    title: t('components.pc.Notepad.unsaved.title'),
    text: t('components.pc.Notepad.unsaved.text', { name: title.value }),
    confirm: t('components.pc.Notepad.unsaved.confirm'),
    danger: true,
  })
})

function limitText() {
  if (text.value.length > PC_LIMITS.textLength)
    text.value = text.value.slice(0, PC_LIMITS.textLength)
}

async function save(as = false) {
  if (fileId.value && !as) {
    if (files.writeText(fileId.value, text.value)) {
      saved.value = text.value
      dialogs.toast(t('components.pc.Notepad.saved'))
    }
    else {
      dialogs.toast(t('composables.usePcFileActions.fail.full'))
    }
    return
  }
  const name = await dialogs.ask({
    title: t('components.pc.Notepad.saveAs'),
    value: node.value?.name ?? t('components.pc.Notepad.untitled'),
    confirm: t('components.pc.Notepad.save'),
  })
  if (!name)
    return
  const made = files.createText(node.value?.parent && node.value.parent !== 'trash'
    ? node.value.parent
    : (props.parent ?? 'documents'), withExtension(name, '.txt'), text.value)
  if (made.ok) {
    fileId.value = made.id
    saved.value = text.value
    dialogs.toast(t('components.pc.Notepad.saved'))
  }
  else {
    dialogs.toast(t(`composables.usePcFileActions.fail.${made.reason}`))
  }
}

async function openOther() {
  const id = await dialogs.pickFile({
    title: t('components.pc.Notepad.open'),
  })
  if (id)
    shell.openNotepad({ file: id })
}

function onKeydown(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
    event.preventDefault()
    void save(event.shiftKey)
  }
}

onMounted(() => area.value?.focus())
</script>

<template>
  <div class="min-h-0 flex flex-1 flex-col bg-white text-gray-900 dark:bg-gray-800 dark:text-gray-100" @keydown="onKeydown">
    <div class="flex flex-wrap items-center gap-1 border-b border-gray-200 p-1.5 dark:border-gray-700">
      <UiButton variant="tonal" tone="brand" size="sm" native-type="button" @click="save()">
        <span class="i-carbon:save" aria-hidden="true" />
        {{ t('components.pc.Notepad.save') }}
      </UiButton>
      <UiButton variant="ghost" tone="neutral" size="sm" native-type="button" @click="save(true)">
        {{ t('components.pc.Notepad.saveAs') }}
      </UiButton>
      <UiButton variant="ghost" tone="neutral" size="sm" native-type="button" @click="shell.openNotepad({ parent })">
        {{ t('components.pc.Notepad.new') }}
      </UiButton>
      <UiButton variant="ghost" tone="neutral" size="sm" native-type="button" @click="openOther">
        {{ t('components.pc.Notepad.open') }}
      </UiButton>
      <span class="ml-auto text-xs text-gray-500 dark:text-gray-400" :class="dirty ? 'font-bold text-amber-600 dark:text-amber-400' : ''">
        {{ dirty ? t('components.pc.Notepad.modified') : t('components.pc.Notepad.count', { n: text.length, max: PC_LIMITS.textLength }) }}
      </span>
    </div>
    <textarea
      ref="area"
      v-model="text"
      class="min-h-0 w-full flex-1 resize-none border-0 bg-transparent p-3 text-base leading-relaxed font-mono outline-none sm:text-sm"
      spellcheck="false"
      :aria-label="title"
      :placeholder="t('components.pc.Notepad.placeholder')"
      @input="limitText"
    />
  </div>
</template>
