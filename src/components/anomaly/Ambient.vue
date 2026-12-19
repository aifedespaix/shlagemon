<script setup lang="ts">
/**
 * Ambiance permanente de l'anomalie : un voile violet sur les bords de l'écran,
 * sans effet sur les clics. Visible seulement quand l'anomalie est active.
 */
const anomaly = useAnomalyStore()
const resistance = useResistanceStore()
// Instancié ici pour que le renouvellement automatique du répulsif tourne dès le chargement.
useAmbushStore()

// Sauvegarde déjà au-delà d'un palier : on rattrape les boîtes et les balles dues.
onMounted(() => {
  if (anomaly.active)
    resistance.claimMilestones()
})
</script>

<template>
  <div v-if="anomaly.active" class="anomaly-ambient" aria-hidden="true" />
</template>

<style scoped>
.anomaly-ambient {
  position: absolute;
  inset: 0;
  z-index: 5;
  pointer-events: none;
  background: radial-gradient(ellipse at 50% 45%, transparent 55%, rgb(192 77 255 / 0.16) 130%);
  mix-blend-mode: screen;
}
</style>
