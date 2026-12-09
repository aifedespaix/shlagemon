<script setup lang="ts">
/**
 * Menu « ⋯ » de l'en-tête d'un panneau : regroupe les actions secondaires
 * (plier, toute la hauteur) pour ne laisser visibles que agrandir et fermer.
 */
export interface PanelMenuItem {
  id: string
  label: string
  icon: string
  /** État de l'option (cochée) quand elle bascule un mode. */
  pressed?: boolean
}

defineProps<{
  label: string
  items: PanelMenuItem[]
}>()

const emit = defineEmits<{ (e: 'select', id: string): void }>()

const open = ref(false)
const root = ref<HTMLElement>()

onClickOutside(root, () => {
  open.value = false
})

function pick(id: string) {
  open.value = false
  emit('select', id)
}
</script>

<template>
  <div ref="root" class="relative" @keydown.esc.stop="open = false">
    <button
      type="button"
      class="panel-action relative h-8 w-9 flex items-center justify-center rounded text-gray-500 transition-colors hover:bg-gray-100 dark:text-gray-300 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:hover:bg-gray-800 dark:hover:text-white"
      :class="open ? 'bg-gray-100 dark:bg-gray-800' : ''"
      :title="label"
      :aria-label="label"
      aria-haspopup="menu"
      :aria-expanded="open"
      @pointerdown.stop
      @click.stop="open = !open"
    >
      <div class="i-carbon-overflow-menu-horizontal" aria-hidden="true" />
    </button>
    <div
      v-if="open"
      role="menu"
      class="absolute right-0 top-full z-50 mt-1 min-w-48 border border-gray-200 rounded-lg bg-white p-1 shadow-lg dark:border-gray-700 dark:bg-gray-900"
      @pointerdown.stop
      @click.stop
    >
      <button
        v-for="item in items"
        :key="item.id"
        type="button"
        role="menuitem"
        class="h-9 w-full flex items-center gap-2 rounded px-2 text-left text-sm text-gray-700 transition-colors hover:bg-gray-100 dark:text-gray-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 dark:hover:bg-gray-800"
        @click="pick(item.id)"
      >
        <div :class="item.icon" class="shrink-0 text-base" aria-hidden="true" />
        <span class="min-w-0 truncate">{{ item.label }}</span>
      </button>
    </div>
  </div>
</template>
