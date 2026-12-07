<script setup lang="ts">
import { storeToRefs } from 'pinia'
import AboutSection from './AboutSection.vue'
import AudioSection from './AudioSection.vue'
import DataSection from './DataSection.vue'
import DisplaySection from './DisplaySection.vue'
import GeneralSection from './GeneralSection.vue'
import ShortcutsSection from './ShortcutsSection.vue'

const props = defineProps<{ modelValue: boolean }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>()

const { t } = useI18n()
const { isMobile } = storeToRefs(useUIStore())
const uid = useId()

type SectionId = 'general' | 'audio' | 'display' | 'shortcuts' | 'data' | 'about'

const sections = computed(() => {
  const list: { id: SectionId, icon: string, component: Component }[] = [
    { id: 'general', icon: 'i-carbon-settings', component: GeneralSection },
    { id: 'audio', icon: 'i-carbon-volume-up', component: AudioSection },
    { id: 'display', icon: 'i-carbon-accessibility', component: DisplaySection },
  ]
  // Keyboard shortcuts make no sense on touch devices.
  if (!isMobile.value)
    list.push({ id: 'shortcuts', icon: 'i-carbon-keyboard', component: ShortcutsSection })
  list.push(
    { id: 'data', icon: 'i-carbon-save', component: DataSection },
    { id: 'about', icon: 'i-carbon-favorite', component: AboutSection },
  )
  return list
})

const active = ref<SectionId>('general')
watch(sections, (list) => {
  if (!list.some(s => s.id === active.value))
    active.value = list[0].id
})

const current = computed(() => sections.value.find(s => s.id === active.value) ?? sections.value[0])
const tabEls = ref<HTMLButtonElement[]>([])
const panel = ref<HTMLElement>()

function label(id: SectionId) {
  return t(`components.settings.SettingsModal.${id}`)
}

function select(id: SectionId) {
  active.value = id
  panel.value?.scrollTo({ top: 0 })
}

/** Arrow keys move between sections (roving tabindex). */
function onNavKey(event: KeyboardEvent, index: number) {
  const vertical = !isMobile.value
  const next = event.key === (vertical ? 'ArrowDown' : 'ArrowRight')
    ? index + 1
    : event.key === (vertical ? 'ArrowUp' : 'ArrowLeft')
      ? index - 1
      : event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? sections.value.length - 1
          : null
  if (next === null)
    return
  event.preventDefault()
  const target = (next + sections.value.length) % sections.value.length
  select(sections.value[target].id)
  nextTick(() => tabEls.value[target]?.focus())
}

const model = computed({
  get: () => props.modelValue,
  set: (v: boolean) => emit('update:modelValue', v),
})
</script>

<template>
  <UiModal
    v-model="model"
    :aria-labelledby="`${uid}-title`"
    class="settings-dialog"
    content-padding="none"
    no-close-button
  >
    <div class="min-h-0 flex flex-1 flex-col md:flex-row">
      <!-- Navigation : liste verticale sur PC, puces défilantes sur mobile -->
      <div class="shrink-0 border-b border-gray-200 md:w-56 md:border-b-0 md:border-r dark:border-white/10">
        <div class="flex items-center justify-between gap-2 px-4 pt-3 md:pb-2">
          <h2 :id="`${uid}-title`" class="text-lg font-bold">
            {{ t('components.settings.SettingsModal.title') }}
          </h2>
          <button
            type="button"
            class="h-11 w-11 flex items-center justify-center rounded-xl text-xl outline-none md:hidden hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-teal-500 dark:hover:bg-white/10 dark:focus-visible:ring-teal-300"
            :aria-label="t('components.settings.SettingsModal.close')"
            @click="model = false"
          >
            <span class="i-carbon-close" aria-hidden="true" />
          </button>
        </div>
        <div
          role="tablist"
          :aria-label="t('components.settings.SettingsModal.sections')"
          :aria-orientation="isMobile ? 'horizontal' : 'vertical'"
          class="no-scrollbar flex gap-1 overflow-x-auto p-2 md:flex-col md:overflow-visible md:px-3"
        >
          <button
            v-for="(s, i) in sections"
            :id="`${uid}-tab-${s.id}`"
            :key="s.id"
            ref="tabEls"
            type="button"
            role="tab"
            :aria-selected="s.id === active"
            :aria-controls="`${uid}-panel`"
            :tabindex="s.id === active ? 0 : -1"
            class="min-h-11 flex shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-teal-500 dark:focus-visible:ring-teal-300"
            :class="s.id === active
              ? 'bg-teal-500/15 text-teal-700 dark:text-teal-300'
              : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-white/5'"
            @click="select(s.id)"
            @keydown="onNavKey($event, i)"
          >
            <span :class="s.icon" class="text-lg" aria-hidden="true" />
            {{ label(s.id) }}
          </button>
        </div>
      </div>

      <!-- Contenu de la section active -->
      <div class="min-h-0 min-w-0 flex flex-1 flex-col">
        <div class="hidden items-center justify-between px-6 pt-4 md:flex">
          <h3 class="text-xl font-bold">
            {{ label(current.id) }}
          </h3>
          <button
            type="button"
            class="h-11 w-11 flex items-center justify-center rounded-xl text-xl outline-none hover:bg-gray-100 focus-visible:ring-2 focus-visible:ring-teal-500 dark:hover:bg-white/10 dark:focus-visible:ring-teal-300"
            :aria-label="t('components.settings.SettingsModal.close')"
            @click="model = false"
          >
            <span class="i-carbon-close" aria-hidden="true" />
          </button>
        </div>
        <div
          :id="`${uid}-panel`"
          ref="panel"
          role="tabpanel"
          :aria-labelledby="`${uid}-tab-${current.id}`"
          tabindex="0"
          class="tiny-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-4 outline-none md:px-6"
        >
          <component :is="current.component" />
        </div>
      </div>
    </div>
  </UiModal>
</template>

<style>
/* Mobile : feuille plein écran ancrée en bas. PC : modale centrée avec navigation latérale. */
.settings-dialog {
  max-width: none !important;
  width: 100% !important;
  height: 92dvh !important;
  max-height: 92dvh !important;
  min-height: 0 !important;
  margin: auto 0 0 0 !important;
}
.settings-dialog .modal-content {
  border-radius: 1.5rem 1.5rem 0 0 !important;
  box-shadow: none !important;
}
@media (min-width: 768px) {
  .settings-dialog {
    max-width: 52rem !important;
    height: min(40rem, 90dvh) !important;
    margin: auto !important;
  }
  .settings-dialog .modal-content {
    border-radius: 1.25rem !important;
  }
}
</style>
