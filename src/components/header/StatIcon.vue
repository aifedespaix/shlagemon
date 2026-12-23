<script setup lang="ts">
import type { HeaderStatId } from '~/stores/headerStats'

/** Icône d'une valeur de la barre du haut. */
defineProps<{ id: HeaderStatId }>()
</script>

<template>
  <span class="inline-flex shrink-0 items-center justify-center" aria-hidden="true">
    <IconShlagidolar v-if="id === 'dol'" class="h-full w-full" />
    <IconShlagidiamond v-else-if="id === 'dia'" class="h-full w-full" />
    <IconShlagpur v-else-if="id === 'pur'" class="h-full w-full" />
    <span v-else-if="id === 'chips'" class="i-mdi:poker-chip h-full w-full text-rose-500" />
    <IconXp v-else-if="id === 'level'" class="h-full w-full" />
    <IconBonus v-else-if="id === 'bonus'" class="h-full w-full" />
    <IconShlagedex v-else-if="id === 'dex'" class="h-full w-full" />
    <span v-else class="i-mdi:star-four-points h-full w-full text-amber-500" />
  </span>
</template>
