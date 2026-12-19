<script setup lang="ts">
import type { BallId } from '~/data/items/shlageball'
import { ballColors } from '~/utils/ball'

/**
 * Icône de Shlagéball en SVG : le cube de brique du jeu, recolorable.
 *
 * Seules deux couleurs sont réglables (haut, bas) ; les faces sombres sont
 * dérivées avec `color-mix`. La saturation permet d'éteindre la ball quand
 * la capture est peu probable ou impossible.
 */
const props = withDefaults(defineProps<{
  /** Ball représentée (couleurs par défaut : Shlagéball). */
  ball?: BallId | null
  /** Côté de l'icône en pixels ; sans valeur, 1em (ou les classes de taille du parent). */
  size?: number
  /** Saturation de 0 (gris) à 1 (pleine couleur). */
  saturation?: number
  /** Texte alternatif : sans lui, l'icône est décorative. */
  label?: string
  /** Contour seul, sans remplissage (ex. espèce jamais capturée). */
  outline?: boolean
  /** Capture validée : le centre de la ball (l'œil) brille et scintille une fois. */
  sparkle?: boolean
}>(), {
  ball: 'shlageball',
  size: undefined,
  saturation: 1,
  label: undefined,
  outline: false,
  sparkle: false,
})

const colors = computed(() => ballColors[props.ball ?? 'shlageball'] ?? ballColors.shlageball)
const style = computed(() => ({
  '--ball-top': colors.value.top,
  '--ball-bottom': colors.value.bottom,
  'width': props.size
    ? `${props.size}px`
    : undefined,
  'height': props.size
    ? `${props.size}px`
    : undefined,
  'filter': props.saturation < 1
    ? `saturate(${Math.max(0, props.saturation)})`
    : undefined,
}))
</script>

<template>
  <svg
    class="ball-icon"
    :class="{ 'is-outline': outline, 'is-sparkle': sparkle }"
    :style="style"
    viewBox="0 0 100 100"
    :role="label ? 'img' : undefined"
    :aria-label="label"
    :aria-hidden="label ? undefined : true"
    focusable="false"
  >
    <g class="edge" stroke-linejoin="round">
      <path class="top" d="M11 23 45 11 89 19 59 30z" />
      <path class="up-left" d="M11 23 59 30V54L11 47z" />
      <path class="up-right" d="M59 30 89 19V44L59 54z" />
      <path class="low-left" d="M11 54 59 61V86L11 76z" />
      <path class="low-right" d="M59 61 89 51V71L59 86z" />
      <path class="band-left" d="M11 47 59 54V61L11 54z" />
      <path class="band-right" d="M59 54 89 44V51L59 61z" />
      <ellipse class="eye-ring" cx="33" cy="52" rx="10" ry="11.5" />
      <ellipse class="eye-mid" cx="33" cy="52" rx="6.5" ry="7.5" />
      <ellipse class="eye" cx="33" cy="52" rx="3.8" ry="4.4" />
    </g>
    <g v-if="sparkle" class="glint">
      <circle class="glint-halo" cx="33" cy="52" r="13" />
      <path class="glint-star" d="M33 33Q35.2 49.8 52 52Q35.2 54.2 33 71Q30.8 54.2 14 52Q30.8 49.8 33 33z" />
    </g>
  </svg>
</template>

<style scoped>
.ball-icon {
  display: block;
  flex: none;
  overflow: visible;
  transition: filter 0.4s ease;
}
.edge {
  stroke: #16130f;
  stroke-width: 2.6;
}
.top {
  fill: color-mix(in srgb, var(--ball-top) 82%, white);
}
.up-left {
  fill: var(--ball-top);
}
.up-right {
  fill: color-mix(in srgb, var(--ball-top) 78%, black);
}
.low-left {
  fill: var(--ball-bottom);
}
.low-right {
  fill: color-mix(in srgb, var(--ball-bottom) 84%, black);
}
.band-left,
.eye-ring {
  fill: #3b3a30;
}
.band-right {
  fill: #2c2b24;
}
.eye-mid {
  fill: #55533f;
  stroke-width: 1.6;
}
.eye {
  fill: #f0d890;
  stroke-width: 1.4;
}
.is-outline .edge {
  stroke: currentColor;
  stroke-width: 5;
}
.is-outline .edge > * {
  fill: transparent;
}
.is-outline .band-left,
.is-outline .band-right,
.is-outline .eye {
  fill: currentColor;
}
.is-sparkle .eye {
  fill: #fff3b0;
}
.glint-halo,
.glint-star {
  fill: #fff6c0;
  transform-box: fill-box;
  transform-origin: center;
  opacity: 0;
  pointer-events: none;
}
.glint-halo {
  animation: glint-halo 0.8s ease-out both;
}
.glint-star {
  animation: glint-star 0.8s ease-out both;
}
@keyframes glint-halo {
  0% {
    opacity: 0;
    transform: scale(0.3);
  }
  30% {
    opacity: 0.95;
    transform: scale(1.1);
  }
  100% {
    opacity: 0;
    transform: scale(2.1);
  }
}
@keyframes glint-star {
  0% {
    opacity: 0;
    transform: scale(0) rotate(0);
  }
  35% {
    opacity: 1;
    transform: scale(1.15) rotate(45deg);
  }
  70% {
    opacity: 0.9;
    transform: scale(0.8) rotate(80deg);
  }
  100% {
    opacity: 0;
    transform: scale(0) rotate(100deg);
  }
}
/* Mouvement réduit : pas d'éclat, seul le centre change de teinte (voir .is-sparkle .eye). */
html.reduce-motion .glint-halo,
html.reduce-motion .glint-star {
  display: none;
}
</style>

<!--
  Taille par défaut sans spécificité (`:where`) : les classes de taille du parent
  (`h-11 w-11`…) l'emportent. Un style scoped aurait toujours gagné contre elles.
-->
<style>
:where(svg.ball-icon) {
  width: 1em;
  height: 1em;
}
</style>
