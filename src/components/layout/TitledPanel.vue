<script setup lang="ts">
import { HAPTIC, vibrate } from '~/utils/haptics'

interface Props {
  title: string
  /** Libellé accessible du bouton de sortie (ex. « Quitter la boutique »). Vide = pas de bouton. */
  exitText: string
  limitSize?: boolean
  /**
   * Whether to display the footer section (slot `footer`).
   *
   * Defaults to `true`.
   */
  showFooter?: boolean
  /**
   * Affiche le bouton de sortie dans l'en-tête (ghost neutre, à gauche).
   *
   * Defaults to `true`.
   */
  showExit?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  limitSize: false,
  showFooter: true,
  showExit: true,
})
const emit = defineEmits<{ (e: 'exit'): void }>()
const slots = useSlots()
const { t } = useI18n()

const isMobile = useMediaQuery('(max-width: 767px)')
const hasExit = computed(() => props.showExit && !!props.exitText)
/** Sur mobile, Quitter descend en pied de panneau, à portée du pouce. */
const exitInFooter = computed(() => hasExit.value && isMobile.value)
const hasHeader = computed(() => (hasExit.value && !isMobile.value) || !!props.title)
const leaving = ref(false)

function prefersReducedMotion() {
  if (typeof document === 'undefined')
    return true
  const html = document.documentElement.classList
  if (html.contains('reduce-motion'))
    return true
  return !html.contains('reduce-motion-off') && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function onExit() {
  if (!exitInFooter.value) {
    emit('exit')
    return
  }
  vibrate(HAPTIC.tick)
  if (prefersReducedMotion()) {
    emit('exit')
    return
  }
  // Sortie douce : le panneau glisse vers le bas avant de se fermer.
  leaving.value = true
  setTimeout(() => {
    leaving.value = false
    emit('exit')
  }, 160)
}
const hasFooter = computed(() => props.showFooter && !!slots.footer)
</script>

<template>
  <section class="titled-panel h-full w-full flex flex-col gap-0.5 overflow-hidden" :class="[showFooter ? 'p-1' : 'p-0', limitSize ? 'max-w-xl' : '', leaving ? 'titled-panel--leaving' : '']" v-bind="$attrs">
    <header v-if="hasHeader" class="grid grid-cols-[1fr_auto_1fr] h-8 shrink-0 items-center gap-1" :class="showFooter ? '' : 'px-1 pt-0.5'">
      <div class="flex justify-start">
        <button
          v-if="hasExit && !exitInFooter"
          type="button"
          class="titled-exit relative h-8 inline-flex items-center gap-1 rounded px-1.5 text-xs text-gray-600 font-semibold transition-colors hover:bg-gray-100 dark:text-gray-300 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:hover:bg-gray-800 dark:hover:text-white"
          :aria-label="props.exitText"
          @click="onExit"
        >
          <div class="i-carbon:arrow-left text-base" aria-hidden="true" />
          {{ t('components.layout.TitledPanel.exit') }}
        </button>
      </div>
      <h2 v-if="props.title" class="min-w-0 truncate text-center text-sm font-bold leading-none">
        {{ props.title }}
      </h2>
      <span v-else />
      <span />
    </header>
    <div class="flex flex-1 flex-col gap-2 overflow-hidden">
      <slot />
    </div>
    <div v-if="hasFooter" class="flex flex-wrap justify-end gap-1 bg-white dark:bg-gray-900">
      <slot name="footer" />
    </div>
    <div v-if="exitInFooter" class="titled-panel__exit shrink-0 pb-[max(0.25rem,env(safe-area-inset-bottom))]" :class="showFooter ? '' : 'px-1'">
      <UiButton
        variant="tonal"
        tone="neutral"
        size="lg"
        block
        native-type="button"
        class="min-h-12"
        :aria-label="props.exitText"
        @click="onExit"
      >
        <div class="i-carbon:logout" aria-hidden="true" />
        {{ t('components.layout.TitledPanel.exit') }}
      </UiButton>
    </div>
  </section>
</template>

<style scoped>
/* Visual height stays 32 px; the touch target reaches 44 px. */
.titled-exit::after {
  content: '';
  position: absolute;
  inset: -0.375rem -0.25rem;
}
.titled-panel {
  transition:
    transform 160ms ease-in,
    opacity 160ms ease-in;
}
.titled-panel--leaving {
  transform: translateY(0.75rem);
  opacity: 0;
}
</style>
