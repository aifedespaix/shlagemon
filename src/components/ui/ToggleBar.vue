<script setup lang="ts">
/**
 * Barre d'interrupteurs sur une ligne, même dessin que les dossiers du
 * Shlagédex (FinishedFilter), mais chaque segment s'allume indépendamment.
 */
defineProps<{
  options: {
    key: string
    icon: string
    label: string
    /** Info-bulle plus bavarde que le libellé. */
    hint: string
    count: number
    active: boolean
  }[]
}>()
const emit = defineEmits<{ toggle: [key: string] }>()
</script>

<template>
  <div class="h-9 min-w-0 flex shrink-0 overflow-hidden border border-gray-300 rounded-lg bg-white dark:border-gray-700 dark:bg-gray-900">
    <button
      v-for="o in options"
      :key="o.key"
      v-tooltip.bottom="o.hint"
      type="button"
      :aria-pressed="o.active"
      class="min-w-0 flex flex-1 items-center justify-center gap-1.5 border-r border-gray-300 px-1 text-xs font-semibold transition-colors last:border-r-0 dark:border-gray-700"
      :class="o.active ? 'bg-brand-500/15 text-brand-700 dark:text-brand-300' : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'"
      @click="emit('toggle', o.key)"
    >
      <span :class="o.icon" class="shrink-0 text-sm" aria-hidden="true" />
      <span class="truncate">{{ o.label }}</span>
      <span class="tabular-nums opacity-70">{{ o.count }}</span>
    </button>
  </div>
</template>
