<script setup lang="ts">
/** A manual hit to display at the point that was tapped. */
export interface ClickPop {
  readonly id: number
  /** Horizontal position in px, relative to the parent. */
  readonly x: number
  /** Vertical position in px, relative to the parent. */
  readonly y: number
  /** Damage dealt by the hit. */
  readonly amount: number
}

/**
 * Feedback of manual hits, drawn exactly where the player tapped:
 * a short shock ring and the damage number popping out of it.
 * Purely decorative (hidden from assistive technologies: the HP bar and the
 * screen-reader messages of the Shlagémon already announce the damage).
 */
const props = defineProps<{
  /** Hits to display; the parent removes them when their animation is over. */
  entries: readonly ClickPop[]
}>()
</script>

<template>
  <div class="pointer-events-none absolute inset-0 z-110 overflow-visible" aria-hidden="true">
    <div
      v-for="pop in props.entries"
      :key="pop.id"
      class="absolute"
      :style="{ left: `${pop.x}px`, top: `${pop.y}px` }"
    >
      <span class="click-ring" />
      <span
        class="click-num select-none text-lg text-yellow-300 font-black"
        :style="{ '--dx': `${(pop.id % 5 - 2) * 6}px` }"
      >-{{ pop.amount.toLocaleString() }}</span>
    </div>
  </div>
</template>

<style scoped>
.click-ring {
  position: absolute;
  left: -18px;
  top: -18px;
  width: 36px;
  height: 36px;
  border-radius: 9999px;
  border: 3px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 0 6px rgba(250, 204, 21, 0.8);
  opacity: 0;
  animation: click-ring 0.3s ease-out forwards;
}
.click-num {
  position: absolute;
  left: 0;
  top: 0;
  white-space: nowrap;
  -webkit-text-stroke: 1px rgba(0, 0, 0, 0.55);
  text-shadow: 0 2px 0 rgba(0, 0, 0, 0.35);
  animation: click-num 0.65s cubic-bezier(0.2, 0.9, 0.3, 1) forwards;
}
@keyframes click-ring {
  0% {
    opacity: 0.9;
    transform: scale(0.3);
  }
  100% {
    opacity: 0;
    transform: scale(1.6);
  }
}
@keyframes click-num {
  0% {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0.4);
  }
  20% {
    opacity: 1;
    transform: translate(calc(-50% + var(--dx) / 2), -110%) scale(1.25);
  }
  45% {
    transform: translate(calc(-50% + var(--dx) / 2), -130%) scale(1);
  }
  100% {
    opacity: 0;
    transform: translate(calc(-50% + var(--dx)), -260%) scale(1);
  }
}

/* Animations réduites : le chiffre reste simplement affiché le temps de sa vie. */
@media (prefers-reduced-motion: reduce) {
  :global(html:not(.reduce-motion-off)) .click-num {
    animation: none;
    transform: translate(-50%, -120%);
  }
  :global(html:not(.reduce-motion-off)) .click-ring {
    display: none;
  }
}
:global(html.reduce-motion) .click-num {
  animation: none;
  transform: translate(-50%, -120%);
}
:global(html.reduce-motion) .click-ring {
  display: none;
}
</style>
