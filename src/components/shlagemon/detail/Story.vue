<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { hasShiny } from '~/utils/shiny'

/** Les lignes d'histoire qui s'ouvrent au niveau 50, au niveau 100 et en shiny. */
const props = defineProps<{ mon: DexShlagemon }>()
const { t } = useI18n()

const chapters = computed(() => [
  { key: 'l50', open: props.mon.lvl >= 50 },
  { key: 'l100', open: props.mon.lvl >= 100 },
  {
    key: 'shiny',
    open: hasShiny(props.mon),
  },
])
</script>

<template>
  <ul class="flex flex-col gap-1.5 text-sm">
    <li
      v-for="chapter in chapters"
      :key="chapter.key"
      class="flex items-start gap-2 rounded-xl bg-gray-100 p-3 dark:bg-white/5"
    >
      <span
        class="mt-0.5 shrink-0"
        :class="chapter.open ? 'i-carbon-book text-violet-500' : 'i-carbon-locked text-gray-400'"
        aria-hidden="true"
      />
      <span v-if="chapter.open" class="text-gray-600 dark:text-gray-300">{{ t(`data.dexLore.${mon.base.id}.${chapter.key}`) }}</span>
      <span v-else class="text-gray-400 italic">{{ t(`components.shlagemon.detail.Story.${chapter.key}`) }}</span>
    </li>
  </ul>
</template>
