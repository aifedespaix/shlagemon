<script setup lang="ts">
/** Étiquette d'état arrondie (principal, shiny, malade…). */
defineProps<{ tone?: string }>()
</script>

<template>
  <li class="chip" :class="tone ?? 'bg-gray-200 dark:bg-white/10'">
    <slot />
  </li>
</template>

<style scoped>
.chip {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  border-radius: 999px;
  padding: 0.125rem 0.625rem;
}
</style>
