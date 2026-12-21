<script setup lang="ts">
/** Bulle de BD affichée sur l'ennemi à chaque coup donné par une secousse. */
export interface MotionBubble {
  readonly id: number
  /** Position en % de la zone de l'ennemi. */
  readonly x: number
  readonly y: number
  /** Inclinaison en degrés. */
  readonly rot: number
  readonly word: string
  /** Gros coup (tous les trois coups de la série). */
  readonly big: boolean
}

const props = defineProps<{ entries: readonly MotionBubble[] }>()
</script>

<template>
  <div class="pointer-events-none absolute inset-0 z-120 overflow-visible" aria-hidden="true">
    <div
      v-for="b in props.entries"
      :key="b.id"
      class="absolute"
      :style="{ left: `${b.x}%`, top: `${b.y}%` }"
    >
      <span
        class="bubble select-none"
        :class="{ big: b.big }"
        :style="{ '--rot': `${b.rot}deg` }"
      >{{ b.word }}</span>
    </div>
  </div>
</template>

<style scoped>
.bubble {
  position: absolute;
  left: 0;
  top: 0;
  display: grid;
  place-items: center;
  min-width: 4.2rem;
  padding: 1.1rem 1rem;
  font-weight: 900;
  font-size: 1.05rem;
  letter-spacing: 0.02em;
  white-space: nowrap;
  color: #111;
  background: #fde047;
  /* Bulle explosive à pointes, à plat (pas de relief). */
  clip-path: polygon(
    50% 0,
    61% 18%,
    82% 8%,
    80% 30%,
    100% 38%,
    82% 52%,
    96% 74%,
    72% 70%,
    66% 94%,
    50% 78%,
    34% 94%,
    28% 70%,
    4% 74%,
    18% 52%,
    0 38%,
    20% 30%,
    18% 8%,
    39% 18%
  );
  transform: translate(-50%, -50%) rotate(var(--rot)) scale(0.4);
  opacity: 0;
  animation: bubble-pop 0.6s cubic-bezier(0.2, 1.2, 0.3, 1) forwards;
}
.bubble.big {
  min-width: 6rem;
  padding: 1.6rem 1.4rem;
  font-size: 1.5rem;
  background: #fb923c;
}
@keyframes bubble-pop {
  0% {
    opacity: 0;
    transform: translate(-50%, -50%) rotate(var(--rot)) scale(0.4);
  }
  25% {
    opacity: 1;
    transform: translate(-50%, -50%) rotate(var(--rot)) scale(1.15);
  }
  70% {
    opacity: 1;
    transform: translate(-50%, -50%) rotate(var(--rot)) scale(1);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -58%) rotate(var(--rot)) scale(0.95);
  }
}
@media (prefers-reduced-motion: reduce) {
  .bubble {
    animation-duration: 0.3s;
  }
}
</style>
