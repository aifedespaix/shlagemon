<script setup lang="ts">
/**
 * Grande carte tactile pour un lieu du village (boutique, arène, etc.).
 * Cible d'au moins 64 px de haut, icône à gauche, texte au centre, chevron toujours tout à droite (accessoire éventuel juste à sa gauche).
 */
withDefaults(defineProps<{
  icon: string
  label: string
  hint?: string
  tone?: 'green' | 'violet' | 'red' | 'sky' | 'amber' | 'pink' | 'gray'
  disabled?: boolean
  hero?: boolean
  /** Short pill next to the label, e.g. how many things are new inside. */
  badge?: string
}>(), {
  hint: undefined,
  tone: 'gray',
  disabled: false,
  hero: false,
  badge: undefined,
})
const emit = defineEmits<{ (e: 'click'): void }>()

const tones: Record<'green' | 'violet' | 'red' | 'sky' | 'amber' | 'pink' | 'gray', string> = {
  green: 'bg-green-100 text-green-700 dark:bg-green-900/60 dark:text-green-300',
  violet: 'bg-violet-100 text-violet-700 dark:bg-violet-900/60 dark:text-violet-300',
  red: 'bg-red-100 text-red-700 dark:bg-red-900/60 dark:text-red-300',
  sky: 'bg-sky-100 text-sky-700 dark:bg-sky-900/60 dark:text-sky-300',
  amber: 'bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300',
  pink: 'bg-pink-100 text-pink-700 dark:bg-pink-900/60 dark:text-pink-300',
  gray: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
}
</script>

<template>
  <div class="relative">
    <button
      type="button"
      class="group w-full flex items-center gap-3 border border-gray-200 rounded-2xl bg-white p-2 text-left shadow-sm transition active:scale-[0.98] dark:border-gray-700 dark:bg-gray-800"
      :class="[
        hero ? 'min-h-20 border-amber-400 bg-amber-50 dark:border-amber-500 dark:bg-amber-950/40' : 'min-h-16',
        disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:border-sky-400 hover:shadow-md',
      ]"
      :disabled="disabled"
      @click="emit('click')"
    >
      <span
        class="h-12 w-12 flex shrink-0 items-center justify-center rounded-xl"
        :class="tones[tone]"
      >
        <span class="h-7 w-7" :class="icon" aria-hidden="true" />
      </span>
      <span class="min-w-0 flex flex-1 flex-col">
        <span class="flex items-center gap-2">
          <span class="truncate text-base font-bold leading-tight">{{ label }}</span>
          <span
            v-if="badge"
            class="shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-xs text-sky-800 font-semibold dark:bg-sky-900/60 dark:text-sky-200"
          >{{ badge }}</span>
        </span>
        <span v-if="hint" class="text-xs text-gray-500 leading-snug dark:text-gray-400">{{ hint }}</span>
      </span>
      <!-- Place réservée à l'accessoire (œuf) : il reste à gauche de la flèche, qui est toujours tout à droite. -->
      <span v-if="$slots.aside" class="w-11 shrink-0" aria-hidden="true" />
      <span class="i-carbon:chevron-right h-5 w-5 shrink-0 text-gray-400 transition group-hover:translate-x-0.5" aria-hidden="true" />
    </button>
    <div v-if="$slots.aside" class="absolute right-10 top-1/2 -translate-y-1/2">
      <slot name="aside" />
    </div>
  </div>
</template>
