<script setup lang="ts">
import type { ExpeditionDifficulty } from '~/utils/laboratoryExpedition'

/** Difficulté d'une mission : quatre pastilles et son nom, partout pareil. */
defineProps<{ level: ExpeditionDifficulty }>()
const { t } = useI18n()
</script>

<template>
  <span class="flex items-center gap-1.5 text-xs font-semibold">
    <span class="flex gap-0.5" aria-hidden="true">
      <span v-for="n in 4" :key="n" class="h-2 w-2 rounded-full bg-brand" :class="n > level ? 'opacity-20' : ''" />
    </span>
    {{ t(`components.laboratory.Expeditions.difficulty.d${level}`) }}
  </span>
</template>
