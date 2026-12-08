<script setup lang="ts">
/** Encart plat d'une fiche Shlagémon : titre en capitales, contenu empilé. */
defineProps<{ title?: string }>()
</script>

<template>
  <section class="block-card">
    <h3 v-if="title" class="label">
      {{ title }}
    </h3>
    <slot />
  </section>
</template>

<style scoped>
.block-card {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  border-radius: 0.75rem;
  padding: 0.75rem;
  background: rgb(0 0 0 / 0.04);
}
.dark .block-card {
  background: rgb(255 255 255 / 0.05);
}
.label {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgb(107 114 128);
}
.dark .label {
  color: rgb(156 163 175);
}
</style>
