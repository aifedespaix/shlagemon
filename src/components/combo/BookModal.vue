<script setup lang="ts">
import { combos } from '~/data/combos'

/** Carnet des mélanges : la recette des trouvailles, une énigme pour le reste. */
const store = useCombosStore()
const { t } = useI18n()
</script>

<template>
  <UiModal
    v-model="store.isBookOpen"
    :title="t('components.combo.BookModal.title', { found: store.count, total: combos.length })"
  >
    <p class="mb-3 text-sm text-gray-600 dark:text-gray-300">
      {{ t('components.combo.BookModal.intro') }}
    </p>
    <ul class="flex flex-col gap-2">
      <li
        v-for="combo in combos"
        :key="combo.id"
        class="flex gap-3 border rounded-lg p-3"
        :class="store.discovered[combo.id] ? 'border-fuchsia-500' : 'border-gray-300 border-dashed dark:border-gray-600'"
      >
        <span
          class="h-6 w-6 shrink-0"
          :class="store.discovered[combo.id] ? [combo.icon, 'text-fuchsia-600 dark:text-fuchsia-300'] : 'i-carbon-help text-gray-400'"
          aria-hidden="true"
        />
        <div v-if="store.discovered[combo.id]" class="min-w-0 flex flex-col gap-0.5">
          <span class="font-semibold">{{ t(combo.name) }}</span>
          <span class="text-xs text-gray-600 dark:text-gray-300">{{ t(combo.recipe) }}</span>
          <span class="text-sm">{{ t(combo.effect) }}</span>
        </div>
        <div v-else class="min-w-0 flex flex-col gap-0.5">
          <span class="text-gray-500 font-semibold dark:text-gray-400">???</span>
          <span class="text-sm italic">{{ t(combo.hint) }}</span>
        </div>
      </li>
    </ul>
  </UiModal>
</template>
