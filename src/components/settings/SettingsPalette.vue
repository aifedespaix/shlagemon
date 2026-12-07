<script setup lang="ts">
import type { PaletteId } from '~/constants/palette'
import { storeToRefs } from 'pinia'
import { PALETTE_IDS } from '~/constants/palette'

/**
 * Sélecteur de palette de couleur, exposé comme un groupe radio (flèches).
 * Chaque pastille porte son propre `data-palette` pour s'afficher dans sa
 * couleur, indépendamment de la palette active.
 */
const { t } = useI18n()
const store = usePaletteStore()
const { palette } = storeToRefs(store)

const buttons = ref<HTMLButtonElement[]>([])

function move(index: number, delta: number) {
  const next = (index + delta + PALETTE_IDS.length) % PALETTE_IDS.length
  store.setPalette(PALETTE_IDS[next])
  nextTick(() => buttons.value[next]?.focus())
}

function label(id: PaletteId) {
  return t(`components.settings.SettingsPalette.names.${id}`)
}
</script>

<template>
  <div
    role="radiogroup"
    :aria-label="t('components.settings.SettingsPalette.label')"
    class="grid grid-cols-2 gap-2 p-2"
  >
    <button
      v-for="(id, i) in PALETTE_IDS"
      :key="id"
      ref="buttons"
      type="button"
      role="radio"
      :data-palette="id"
      :aria-checked="id === palette"
      :tabindex="id === palette ? 0 : -1"
      class="min-h-14 flex items-center gap-3 border-2 rounded-xl bg-white px-3 py-2 text-left text-sm font-medium outline-none transition-colors dark:bg-gray-800 focus-visible:ring-2 focus-visible:ring-brand-500 dark:focus-visible:ring-brand-300"
      :class="id === palette
        ? 'border-brand text-brand-ink'
        : 'border-transparent text-gray-700 hover:border-gray-300 dark:text-gray-200 dark:hover:border-gray-600'"
      @click="store.setPalette(id)"
      @keydown.right.prevent="move(i, 1)"
      @keydown.down.prevent="move(i, 1)"
      @keydown.left.prevent="move(i, -1)"
      @keydown.up.prevent="move(i, -1)"
    >
      <span class="flex shrink-0" aria-hidden="true">
        <span class="h-6 w-6 rounded-full bg-brand ring-2 ring-white dark:ring-gray-800" />
        <span class="h-6 w-6 rounded-full bg-brand-300 ring-2 ring-white -ml-2 dark:ring-gray-800" />
        <span class="h-6 w-6 rounded-full bg-brand-700 ring-2 ring-white -ml-2 dark:ring-gray-800" />
      </span>
      <span class="min-w-0 flex-1 truncate">{{ label(id) }}</span>
      <span v-if="id === palette" class="i-carbon-checkmark shrink-0 text-lg" aria-hidden="true" />
    </button>
  </div>
</template>
