<script setup lang="ts">
import { getZoneTheme } from '~/utils/battleTheme'

/**
 * Décor de la scène de combat : dégradé de la zone, lueur teintée selon le type
 * de l'ennemi et voile sombre en mode nuit. Purement décoratif.
 */
const props = defineProps<{
  /** Identifiant de la zone courante (détermine le dégradé). */
  zoneId?: string
  /** Couleur du type principal de l'ennemi (lueur et ombre au sol). */
  tint?: string
}>()

const anomaly = useAnomalyStore()

const theme = computed(() => getZoneTheme(props.zoneId))
const style = computed(() => ({
  '--scene-top': theme.value.top,
  '--scene-mid': theme.value.mid,
  '--scene-bottom': theme.value.bottom,
  '--scene-tint': props.tint ?? '#94a3b8',
}))
</script>

<template>
  <div class="scene-bg pointer-events-none absolute inset-0 overflow-hidden" :class="{ 'scene-dark': theme.dark }" :style="style" aria-hidden="true">
    <div class="scene-glow" />
    <div v-if="anomaly.active" class="scene-psy" />
    <FestivalSea />
    <div class="scene-night" />
    <WeatherLayer />
    <FestivalGarland />
    <FestivalLanterns />
    <FestivalEqualizer />
    <FestivalBunting />
    <FestivalHaunt />
  </div>
</template>

<style scoped>
.scene-bg {
  background: linear-gradient(180deg, var(--scene-top) 0%, var(--scene-mid) 55%, var(--scene-bottom) 100%);
  transition: background 0.6s ease;
}
.scene-glow {
  position: absolute;
  top: 6%;
  right: 4%;
  width: 62%;
  height: 52%;
  background: radial-gradient(
    ellipse at center,
    color-mix(in srgb, var(--scene-tint) 45%, transparent) 0%,
    transparent 70%
  );
  transition: background 0.6s ease;
}
.scene-psy {
  position: absolute;
  inset: -40%;
  /*
   * Anomalie : un vortex lent de couleurs saturées sous la scène. Aucun filtre ni
   * mode de fusion : un blur(36px) + soft-light sur une couche 1,8× la scène qui
   * tourne obligeait le GPU à reflouter et refusionner toute la scène à chaque image.
   * Le dégradé conique est déjà doux, la transformation reste seule sur sa couche.
   */
  background: conic-gradient(from 0deg at 50% 50%, #c04dff, #4cd6a0, #ffd34d, #ff4d8d, #4dc0ff, #c04dff);
  opacity: 0.2;
  animation: psy-spin 48s linear infinite;
  will-change: transform;
}
@keyframes psy-spin {
  to {
    transform: rotate(360deg);
  }
}
html.reduce-motion .scene-psy {
  animation: none;
}
.scene-night {
  position: absolute;
  inset: 0;
  background: rgba(15, 23, 42, 0);
}
:global(.dark .scene-night) {
  background: rgba(15, 23, 42, 0.55);
}
:global(.dark .scene-dark .scene-night) {
  background: rgba(15, 23, 42, 0.3);
}
</style>
