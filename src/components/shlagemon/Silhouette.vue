<script setup lang="ts">
/**
 * Silhouette d'un Shlagémon inconnu : sprite noirci, sans nom. Passe par
 * ShlagemonImage (règle du projet) ; filtre non scoped (cf. Image.vue).
 */
defineProps<{ id: string }>()
</script>

<template>
  <ShlagemonImage :id="id" alt="" class="shlagemon-silhouette" aria-hidden="true" />
</template>

<style>
.shlagemon-silhouette img {
  filter: brightness(0) opacity(0.55);
}
.dark .shlagemon-silhouette img {
  filter: brightness(0) invert(1) opacity(0.4);
}
</style>
