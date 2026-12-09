<script setup lang="ts">
import type { LootRarity } from '~/type/lootbox'

/**
 * Gerbe de particules plates (étoiles à 4 branches et carrés) qui partent du
 * centre de la scène. Uniquement `transform` et `opacity`, donc composité GPU.
 * Les valeurs aléatoires sont tirées au montage (jamais rendu côté serveur :
 * le composant n'est monté qu'au moment de l'éclat).
 */
const props = withDefaults(defineProps<{
  rarity: LootRarity
  count: number
  /** Portée maximale en pixels. */
  reach?: number
  /** `fall` : pluie de confettis qui tombe du haut au lieu d'une gerbe. */
  mode?: 'burst' | 'fall'
}>(), { reach: 150, mode: 'burst' })

const palette = [
  'var(--lc)',
  '#fde68a',
  '#fff',
  'var(--lc)',
  '#f472b6',
]

const parts = Array.from({ length: props.count }, (_, i) => {
  const angle = i * 2.399963 + Math.random() * 0.5
  const dist = props.reach * (0.45 + Math.random() * 0.55)
  const fall = props.mode === 'fall'
  const size = 5 + Math.random() * (props.rarity >= 3
    ? 9
    : 7)
  return {
    style: {
      '--dx': `${fall
        ? (Math.random() - 0.5) * 320
        : Math.cos(angle) * dist}px`,
      '--dy': `${fall
        ? 260 + Math.random() * 60
        : Math.sin(angle) * dist * 0.85}px`,
      '--sx': `${fall
        ? (Math.random() - 0.5) * 300
        : 0}px`,
      '--sy': fall ? '-170px' : '0px',
      '--rot': `${(Math.random() - 0.5) * 540}deg`,
      '--dur': `${(fall ? 1.8 : 0.8) + Math.random() * 0.9}s`,
      '--delay': `${fall
        ? Math.random() * 1.6
        : Math.random() * 0.12}s`,
      'width': `${size}px`,
      'height': `${size}px`,
      'background': palette[i % palette.length],
    },
    star: i % 3 !== 2,
  }
})
</script>

<template>
  <span class="sparkles" :class="`is-${props.mode}`" aria-hidden="true">
    <i v-for="(p, i) in parts" :key="i" :class="{ star: p.star }" :style="p.style" />
  </span>
</template>

<style scoped>
.sparkles {
  position: absolute;
  left: 50%;
  top: 46%;
  width: 0;
  height: 0;
  pointer-events: none;
}
.sparkles i {
  position: absolute;
  left: 0;
  top: 0;
  margin: -4px 0 0 -4px;
  opacity: 0;
  will-change: transform, opacity;
  animation: fly var(--dur) cubic-bezier(0.15, 0.7, 0.3, 1) var(--delay) both;
}
.sparkles i.star {
  clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%);
  scale: 1.5;
}
.is-fall i {
  animation-name: fall;
  animation-timing-function: linear;
}
@keyframes fly {
  0% {
    opacity: 0;
    transform: translate(0, 0) scale(0.2) rotate(0);
  }
  12% {
    opacity: 1;
    transform: translate(calc(var(--dx) * 0.25), calc(var(--dy) * 0.25)) scale(1.1) rotate(calc(var(--rot) * 0.2));
  }
  100% {
    opacity: 0;
    transform: translate(var(--dx), calc(var(--dy) + 40px)) scale(0.1) rotate(var(--rot));
  }
}
@keyframes fall {
  0% {
    opacity: 0;
    transform: translate(var(--sx), var(--sy)) rotate(0);
  }
  10% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translate(calc(var(--sx) + var(--dx) * 0.2), var(--dy)) rotate(var(--rot));
  }
}
</style>
