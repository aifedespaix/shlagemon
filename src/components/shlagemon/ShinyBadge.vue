<script setup lang="ts">
/**
 * Médaillon shiny d'une carte du Shlagédex : même emplacement, même forme pour le
 * shiny (étoile dorée) et l'ultra shiny (même étoile, arc-en-ciel, liseré arc-en-ciel).
 * Invisible pour un Shlagémon normal.
 */
defineProps<{
  /** Le Shlagémon est shiny. */
  shiny: boolean
  /** Le Shlagémon est ultra shiny (un shiny « plus plus »). */
  ultra: boolean
}>()
const { t } = useI18n()
</script>

<template>
  <span
    v-if="shiny || ultra"
    v-tooltip="ultra ? t('components.shlagemon.ListItem.ultra') : t('components.shlagemon.ListItem.shiny')"
    role="img"
    class="shiny-badge pointer-events-auto"
    :class="ultra ? 'is-ultra' : 'is-shiny'"
    :aria-label="ultra ? t('components.shlagemon.ListItem.ultra') : t('components.shlagemon.ListItem.shiny')"
  >
    <span class="i-mdi:star-four-points" :class="ultra ? 'ultra-star' : 'text-yellow-500'" aria-hidden="true" />
  </span>
</template>

<style scoped>
.shiny-badge {
  display: inline-grid;
  place-items: center;
  width: 1.25rem;
  height: 1.25rem;
  border-radius: 0.4rem;
  font-size: 0.85rem;
  border: 2px solid transparent;
  background: #fff;
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.3);
}
.dark .shiny-badge {
  background: rgb(17 24 39);
}
.is-shiny {
  border-color: rgb(234 179 8);
}
/* Liseré arc-en-ciel : fond plein dans la boîte intérieure, dégradé conique dans la bordure. */
.is-ultra {
  background:
    linear-gradient(#fff, #fff) padding-box,
    conic-gradient(#f87171, #fbbf24, #a3e635, #34d399, #38bdf8, #818cf8, #e879f9, #f87171) border-box;
}
.dark .is-ultra {
  background:
    linear-gradient(rgb(17 24 39), rgb(17 24 39)) padding-box,
    conic-gradient(#f87171, #fbbf24, #a3e635, #34d399, #38bdf8, #818cf8, #e879f9, #f87171) border-box;
}
</style>
