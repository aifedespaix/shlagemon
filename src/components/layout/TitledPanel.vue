<script setup lang="ts">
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

const hasExit = computed(() => props.showExit && !!props.exitText)
const hasHeader = computed(() => hasExit.value || !!props.title)
const hasFooter = computed(() => props.showFooter && !!slots.footer)
</script>

<template>
  <section class="h-full w-full flex flex-col gap-1 overflow-hidden" :class="[showFooter ? 'p-1' : 'p-0', limitSize ? 'max-w-xl' : '']" v-bind="$attrs">
    <header v-if="hasHeader" class="grid grid-cols-[1fr_auto_1fr] min-h-11 items-center gap-1" :class="showFooter ? '' : 'px-1 pt-1'">
      <div class="flex justify-start">
        <UiButton
          v-if="hasExit"
          variant="ghost"
          tone="neutral"
          native-type="button"
          :aria-label="props.exitText"
          @click="emit('exit')"
        >
          <div class="i-carbon:arrow-left" aria-hidden="true" />
          {{ t('components.layout.TitledPanel.exit') }}
        </UiButton>
      </div>
      <h2 v-if="props.title" class="truncate text-center font-bold">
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
  </section>
</template>
