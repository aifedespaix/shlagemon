<script setup lang="ts">
/** Démarre le suivi de la fête du moment et pose son décor. */
const { edition, quests } = useFestival()
const decor = computed(() => {
  const load = edition.value?.festival.decor
  return load && quests.value.length
    ? defineAsyncComponent(load)
    : null
})
</script>

<template>
  <component :is="decor" v-if="decor" :key="edition?.key" />
</template>
