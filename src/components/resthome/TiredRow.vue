<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'

/** Une ligne « à coucher » : sprite, nom, barre de fatigue, bouton. */
const props = defineProps<{ mon: DexShlagemon, full: boolean }>()
const emit = defineEmits<{ (e: 'lay', mon: DexShlagemon): void }>()
const fatigue = useFatigueStore()
const { t } = useI18n()
const exhausted = computed(() => fatigue.exhausted(props.mon))
</script>

<template>
  <li class="tired-row flex items-center gap-3 border rounded-xl px-2.5 py-2" :class="exhausted ? 'border-red-400/70 dark:border-red-500/60' : 'border-gray-200 dark:border-gray-700'" bg="white dark:gray-800">
    <div class="h-12 w-12 shrink-0">
      <ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" :shiny="mon.isShiny" :ultra="mon.isUltra" />
    </div>
    <div class="min-w-0 flex flex-1 flex-col gap-0.5">
      <span class="flex items-baseline gap-1.5 truncate font-bold">
        {{ t(mon.base.name) }}
        <span class="text-xs text-gray-500 font-medium dark:text-gray-400">{{ t('components.resthome.TiredRow.level', { lvl: mon.lvl }) }}</span>
      </span>
      <ShlagemonFatigueBar :mon="mon" always />
    </div>
    <UiButton size="sm" variant="plain" :disabled="full" @click="emit('lay', mon)">
      {{ full ? t('components.resthome.TiredRow.full') : t('components.resthome.TiredRow.lay') }}
    </UiButton>
  </li>
</template>
