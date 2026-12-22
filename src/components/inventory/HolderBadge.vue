<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'

/** Petite bouille du porteur, posée dans le coin de la vignette d'un objet. */
defineProps<{ mon: DexShlagemon }>()
const { t } = useI18n()
</script>

<template>
  <span class="pointer-events-none absolute h-6 w-6 flex items-center justify-center overflow-hidden border-2 border-brand-400 rounded-full bg-white -bottom-1 -right-1 dark:bg-gray-900">
    <ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" :shiny="mon.isShiny" :ultra="mon.isUltra" class="h-full w-full object-contain" />
  </span>
</template>
