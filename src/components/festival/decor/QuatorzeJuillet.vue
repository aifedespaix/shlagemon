<script setup lang="ts">
/**
 * 14 juillet : un feu d'artifice tricolore le soir (de 20 h à 7 h), tiré avec
 * des mortiers de supermarché : de temps en temps l'un d'eux fait long feu.
 * Les fanions sont dans la scène de combat (`festival/Bunting.vue`).
 */
import { isNightAt } from '~/utils/weather'

const reduced = useReducedMotion()
const store = useFestivalStore()
const night = computed(() => isNightAt(store.now))

const bursts = [
  {
    left: '20%',
    top: '18%',
    color: '#2d5bd1',
    delay: 0,
  },
  {
    left: '76%',
    top: '12%',
    color: '#dc2626',
    delay: 1.3,
  },
  {
    left: '50%',
    top: '28%',
    color: '#f1c40f',
    delay: 2.9,
  },
]
const rays = Array.from({ length: 12 }, (_, i) => i * 30)
</script>

<template>
  <div v-if="!reduced && night" class="fireworks" aria-hidden="true" data-test="bastille-fireworks">
    <span
      v-for="burst in bursts"
      :key="burst.left"
      class="burst"
      :style="{ 'left': burst.left, 'top': burst.top, 'color': burst.color, '--delay': `${burst.delay}s` }"
    >
      <span v-for="angle in rays" :key="angle" class="ray" :style="{ rotate: `${angle}deg` }"><i /></span>
    </span>
    <span class="dud" />
  </div>
</template>

<style scoped>
.fireworks {
  position: fixed;
  inset: 0;
  z-index: 45;
  overflow: hidden;
  pointer-events: none;
}
.burst,
.ray {
  position: absolute;
}
.ray i {
  position: absolute;
  left: -2px;
  width: 4px;
  height: 12px;
  border-radius: 2px;
  background: currentcolor;
  opacity: 0;
  animation: burst 4.6s ease-out var(--delay) infinite;
}
/* Le pétard mouillé : il monte à peine, hésite et retombe. */
.dud {
  position: absolute;
  left: 9%;
  bottom: -12px;
  width: 4px;
  height: 10px;
  border-radius: 2px;
  background: #f97316;
  animation: dud 11s ease-in-out 5s infinite both;
}
@keyframes burst {
  0% {
    transform: translateY(-6px) scaleY(0.4);
    opacity: 0;
  }
  6% {
    opacity: 0.85;
  }
  26% {
    transform: translateY(-60px) scaleY(0.7);
    opacity: 0;
  }
  100% {
    opacity: 0;
  }
}
@keyframes dud {
  0% {
    transform: translate(0, 0);
    opacity: 1;
  }
  10% {
    transform: translate(8px, -22vh) rotate(25deg);
  }
  13% {
    transform: translate(14px, -23vh) rotate(100deg);
  }
  22%,
  100% {
    transform: translate(40px, 20px) rotate(400deg);
    opacity: 0;
  }
}
</style>
