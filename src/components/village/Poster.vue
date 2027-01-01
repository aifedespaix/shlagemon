<script setup lang="ts">
import type { OCCUPATION_POSTERS } from '~/data/villageOccupation'

/** Une affiche de propagande. */
defineProps<{ poster: typeof OCCUPATION_POSTERS[number], town: string }>()
const { t } = useI18n()
</script>

<template>
  <div class="poster">
    <b>{{ t(`data.villageOccupation.poster.${poster}.title`, { town }) }}</b>
    <small>{{ t(`data.villageOccupation.poster.${poster}.sign`) }}</small>
  </div>
</template>

<style scoped>
/* Du papier collé : les mêmes couleurs dans les deux thèmes. */
.poster {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.25rem;
  min-width: 0;
  padding: 0.5rem;
  border: 3px solid #15131c;
  background: #b3121f;
  color: #fff7e6;
  text-align: center;
  text-wrap: balance;
  rotate: -1.5deg;
}
.poster:nth-of-type(even) {
  background: #15131c;
  border-color: #b3121f;
  rotate: 1.5deg;
}
.poster b {
  font:
    400 1.05rem/1.05 'Shlag Poster',
    Impact,
    sans-serif;
  text-transform: uppercase;
}
.poster small {
  font-size: 0.6875rem;
  line-height: 1.15;
  opacity: 0.85;
}
</style>
