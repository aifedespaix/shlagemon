<script setup lang="ts">
/**
 * Panneau du mode Multi-EXP : feuille du bas sur téléphone (gabarit des
 * modales, glisser pour fermer), et sur PC un tiroir qui monte dans la colonne
 * du Shlagédex, pour garder le combat visible.
 */
const props = defineProps<{ modelValue: boolean, title: string }>()
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void }>()
const { t } = useI18n()
const ui = useUIStore()
const panel = ref<HTMLElement | null>(null)

const close = () => emit('update:modelValue', false)
let opener: HTMLElement | null = null
watch(() => props.modelValue, async (open) => {
  if (ui.isMobile)
    return
  if (open) {
    opener = document.activeElement as HTMLElement | null
    await nextTick()
    panel.value?.focus()
  }
  else {
    opener?.focus()
  }
})
</script>

<template>
  <UiModal v-if="ui.isMobile" :model-value="modelValue" :title="title" @update:model-value="value => emit('update:modelValue', value)">
    <slot />
  </UiModal>
  <Transition v-else name="dock">
    <div v-if="modelValue" class="dock absolute inset-0 z-50 flex flex-col justify-end" @click.self="close">
      <div
        ref="panel"
        class="dock-panel max-h-[85%] flex flex-col overflow-hidden rounded-t-2xl bg-white shadow-lg outline-none dark:bg-gray-900"
        role="dialog"
        :aria-label="title"
        tabindex="-1"
        @keydown.esc.stop="close"
      >
        <header class="flex shrink-0 items-center justify-between gap-2 pl-4 pr-2 pt-1">
          <h2 class="text-base font-bold">
            {{ title }}
          </h2>
          <UiButton variant="ghost" tone="neutral" :aria-label="t('components.ui.Modal.close')" @click="close">
            <span class="i-carbon-close text-xl" aria-hidden="true" />
          </UiButton>
        </header>
        <div class="tiny-scrollbar min-h-0 flex flex-col overflow-y-auto overscroll-contain px-3 pb-3 pt-1">
          <slot />
        </div>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.dock {
  background: rgb(15 23 42 / 0.4);
}
.dock-enter-active,
.dock-leave-active {
  transition: background-color 0.2s ease;
}
.dock-enter-active .dock-panel,
.dock-leave-active .dock-panel {
  transition: transform 0.25s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.dock-enter-from,
.dock-leave-to {
  background: transparent;
}
.dock-enter-from .dock-panel,
.dock-leave-to .dock-panel {
  transform: translateY(100%);
}
:global(html.reduce-motion .dock *) {
  transition: none !important;
}
</style>
