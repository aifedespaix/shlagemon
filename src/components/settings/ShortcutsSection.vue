<script setup lang="ts">
import type { ItemId } from '~/data/items'
import type { ShortcutEntry } from '~/stores/shortcuts'
import { allItems } from '~/data/items'
import SettingsGroup from './SettingsGroup.vue'

const store = useShortcutsStore()
const { t } = useI18n()

const itemOptions = computed(() =>
  allItems.map(i => ({
    label: t(i.name),
    value: i.id,
  })),
)

function updateKey(index: number, key: string) {
  store.update(index, { ...store.shortcuts[index], key })
}

function updateItem(index: number, itemId: ItemId) {
  const entry: ShortcutEntry = {
    key: store.shortcuts[index].key,
    action: { type: 'use-item', itemId },
  }
  store.update(index, entry)
}

function addShortcut() {
  store.add({
    key: '',
    action: { type: 'use-item', itemId: allItems[0].id as ItemId },
  })
}
</script>

<template>
  <div class="flex flex-col gap-5">
    <p class="px-1 text-sm text-gray-600 dark:text-gray-300">
      {{ t('components.settings.ShortcutsSection.description') }}
    </p>
    <SettingsGroup>
      <p
        v-if="!store.shortcuts.length"
        class="px-3 py-4 text-center text-sm text-gray-500 dark:text-gray-400"
      >
        {{ t('components.settings.ShortcutsSection.empty') }}
      </p>
      <ul v-else class="flex flex-col gap-1" :aria-label="t('components.settings.ShortcutsSection.title')">
        <li
          v-for="(sc, idx) in store.shortcuts"
          :key="idx"
          class="flex items-center gap-2 rounded-xl px-2 py-1"
        >
          <UiKeyCapture
            class="w-14 shrink-0"
            :model-value="sc.key"
            @update:model-value="val => updateKey(idx, val)"
          />
          <UiSelectOption
            class="min-w-0 flex-1"
            :model-value="sc.action.type === 'use-item' ? sc.action.itemId : ''"
            :options="itemOptions"
            @update:model-value="val => updateItem(idx, val as ItemId)"
          />
          <button
            type="button"
            class="h-11 w-11 flex shrink-0 items-center justify-center rounded-xl text-gray-500 outline-none hover:bg-gray-200 focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-white/10"
            :aria-label="t('components.settings.ShortcutsSection.remove', { n: idx + 1 })"
            @click="store.remove(idx)"
          >
            <div class="i-carbon-close" aria-hidden="true" />
          </button>
        </li>
      </ul>
    </SettingsGroup>
    <div class="flex flex-wrap gap-2">
      <UiButton type="primary" class="min-h-11 gap-2" @click="addShortcut">
        <div class="i-carbon-add" aria-hidden="true" />
        {{ t('components.settings.ShortcutsSection.add') }}
      </UiButton>
      <UiButton variant="outline" class="min-h-11 gap-2" @click="store.reset()">
        <div class="i-carbon-reset" aria-hidden="true" />
        {{ t('components.settings.ShortcutsSection.reset') }}
      </UiButton>
    </div>
  </div>
</template>
