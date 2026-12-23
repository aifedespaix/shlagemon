<script setup lang="ts">
/** Feuilles mortes de septembre, craie et post-it sur le bandeau du journal. Purement décoratif. */
const reduced = useReducedMotion()
/** Position (%), taille (px), durée (s), retard (s) et couleur de chaque feuille. */
const leaves = [
  [6, 22, 17, 0, '#d97706'],
  [22, 17, 23, -9, '#b45309'],
  [41, 20, 19, -15, '#ca8a04'],
  [58, 16, 26, -4, '#c2410c'],
  [74, 24, 21, -12, '#d97706'],
  [89, 18, 18, -7, '#b45309'],
] as const
</script>

<template>
  <div v-if="!reduced" class="leaves" aria-hidden="true" data-test="rentree-leaves">
    <span
      v-for="([left, size, duration, delay, color], i) in leaves"
      :key="i"
      class="leaf"
      :style="{ left: `${left}%`, color, animationDuration: `${duration}s`, animationDelay: `${delay}s` }"
    >
      <!-- Une feuille d'érable : la forme se lit même petite. -->
      <svg viewBox="0 0 24 24" :width="size" :height="size">
        <path d="M12 1l2.5 5 3.5-1.5-1 7 5-3-1 4 2 1-6 5 1 2.5-6-1-6 1 1-2.5-6-5 2-1-1-4 5 3-1-7 3.5 1.5Z" fill="currentColor" />
        <path d="M12 8v15" stroke="#78350f" stroke-width="1.5" stroke-linecap="round" />
      </svg>
    </span>
  </div>
</template>

<style scoped>
.leaves {
  position: fixed;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  z-index: 40;
  opacity: 0.85;
}
/* Chaque colonne fait toute la hauteur : la translation va du haut jusqu'en bas. */
.leaf {
  position: absolute;
  top: 0;
  height: 100%;
  animation: leaf-fall linear infinite;
  will-change: transform;
}
.leaf svg {
  display: block;
  animation: leaf-sway 2.6s ease-in-out infinite alternate;
}
@keyframes leaf-fall {
  from {
    transform: translateY(-24px);
  }
  to {
    transform: translateY(100%);
  }
}
@keyframes leaf-sway {
  from {
    transform: translateX(-14px) rotate(-45deg);
  }
  to {
    transform: translateX(14px) rotate(60deg);
  }
}
</style>

<style>
/* Le bandeau : un tableau rayé à la craie et un post-it oublié sur le bord. */
[data-festival='rentree'] {
  position: relative;
  margin-top: 6px;
  background:
    repeating-linear-gradient(90deg, rgb(0 137 123 / 0.55) 0 7px, transparent 7px 11px) 8px calc(100% - 2px) /
      calc(100% - 16px) 2px no-repeat,
    linear-gradient(180deg, rgb(0 137 123 / 0.2), rgb(0 137 123 / 0.06));
}
[data-festival='rentree']::before {
  content: '';
  position: absolute;
  top: -7px;
  left: 42%;
  width: 22px;
  height: 11px;
  background: #fde047;
  transform: rotate(-5deg);
  pointer-events: none;
}
</style>
