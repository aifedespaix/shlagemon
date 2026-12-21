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
  /** Force du coup dans la fourchette possible, de 0 (plancher) à 1 (plafond). */
  readonly power: number
  /** Gros coup : un coup sur trois d'une série rapprochée. */
  readonly big: boolean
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
      <span class="click-ring" :class="{ 'tier-big': pop.big }" />
      <span
        class="click-num select-none font-black"
        :class="[pop.big ? 'tier-big' : pop.power >= 0.66 ? 'tier-strong' : 'tier-normal']"
        :style="{ '--dx': `${(pop.id % 5 - 2) * 6}px` }"
      >-<UiNum :value="pop.amount" /></span>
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
  border: 2px solid rgba(255, 255, 255, 0.9);
  opacity: 0;
  animation: click-ring 0.3s ease-out forwards;
}
.tier-normal {
  font-size: 1.125rem;
  color: #fff;
}
.tier-strong {
  font-size: 1.5rem;
  color: #fbbf24;
}
.tier-big {
  font-size: 2rem;
  color: #f43f5e;
}
.click-ring.tier-big {
  border-color: #f43f5e;
  width: 56px;
  height: 56px;
  left: -28px;
  top: -28px;
}
.click-num {
  position: absolute;
  left: 0;
  top: 0;
  white-space: nowrap;
  /* Aplat : contour net autour du chiffre, ni ombre ni relief. */
  paint-order: stroke fill;
  -webkit-text-stroke: 4px rgba(0, 0, 0, 0.6);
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
  :global(html:not(.reduce-motion-off) .click-num) {
    animation: none;
    transform: translate(-50%, -120%);
  }
  :global(html:not(.reduce-motion-off) .click-ring) {
    display: none;
  }
}
:global(html.reduce-motion .click-num) {
  animation: none;
  transform: translate(-50%, -120%);
}
:global(html.reduce-motion .click-ring) {
  display: none;
}
</style>
