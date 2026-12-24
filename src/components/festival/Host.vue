<script setup lang="ts">
/** Démarre le suivi de la fête du moment et pose son décor. */
const { edition, quests } = useFestival()
// Le chargeur seul ne change pas quand l'horloge avance : le décor n'est créé
// qu'une fois, au lieu d'être remonté (et de repartir à zéro) chaque minute.
const loader = computed(() => quests.value.length
  ? edition.value?.festival.decor
  : undefined)
const decor = computed(() => loader.value
  ? markRaw(defineAsyncComponent(loader.value))
  : null)
</script>

<template>
  <component :is="decor" v-if="decor" :key="edition?.key" />
</template>
