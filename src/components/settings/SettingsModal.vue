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
    :title="t('components.settings.SettingsModal.title')"
    size="xl"
    fill
    content-padding="none"
  >
    <div class="min-h-0 flex flex-1 flex-col md:flex-row">
      <!-- Navigation : liste verticale sur PC, puces défilantes sur mobile -->
      <div class="shrink-0 border-b border-gray-200 md:w-56 md:border-b-0 md:border-r dark:border-white/10">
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
            class="min-h-11 flex shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-500 dark:focus-visible:ring-brand-300"
            :class="s.id === active
              ? 'bg-brand/15 text-brand-ink'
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
