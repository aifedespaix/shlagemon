<script setup lang="ts">
/** La pancarte du Village F : consigne à l'arrivée d'un jeu, puis son résultat. */
defineProps<{
  title: string
  /** Résultat : le titre devient un coup de tampon, vert ou rouge. */
  mark?: 'yes' | 'no'
  stars?: number
  starsLabel?: string
}>()
</script>

<template>
  <div class="notice" :class="{ 'notice--end': mark }">
    <b class="notice__title" :class="mark && `notice__title--${mark}`">{{ title }}</b>
    <span v-if="stars !== undefined" class="notice__stars" role="img" :aria-label="starsLabel">
      <i v-for="i in 3" :key="i" :class="{ 'is-on': i <= stars }" :style="{ '--i': i }">{{ i <= stars ? '★' : '☆' }}</i>
    </span>
    <slot />
    <div class="notice__actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped>
/* Une pancarte : papier le jour, carton sombre en thème sombre. */
.notice {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  width: min(calc(100% - 1rem), 27rem);
  max-height: calc(100% - 0.5rem);
  padding: 1rem;
  border: 3px solid #15131c;
  border-radius: 0.75rem;
  background: #fffaf0;
  color: #15131c;
  font-size: 0.9375rem;
  line-height: 1.3;
  text-align: center;
  text-wrap: balance;
  animation: hang 0.35s cubic-bezier(0.3, 1.5, 0.5, 1) both;
}
.notice__title {
  font:
    400 1.75rem/1.05 'Shlag Poster',
    Impact,
    sans-serif;
  text-transform: uppercase;
}
.notice__title--yes,
.notice__title--no {
  padding: 0.25rem 0.75rem;
  border: 4px solid;
  border-radius: 0.5rem;
  rotate: -4deg;
  animation: stamp 0.18s cubic-bezier(0.5, 0, 0.9, 0.5) 0.3s both;
}
.notice__title--yes {
  color: #15803d;
}
.notice__title--no {
  color: #b91c1c;
}
.notice__stars {
  display: flex;
  gap: 0.25rem;
  color: #d97706;
  font-size: 2.25rem;
  line-height: 1;
}
.notice__stars i {
  font-style: normal;
}
.notice__stars .is-on {
  animation: star 0.25s cubic-bezier(0.3, 1.8, 0.5, 1) calc(0.35s + var(--i) * 0.16s) both;
}
.notice__actions {
  display: flex;
  gap: 0.5rem;
  width: 100%;
}
.notice__actions > :deep(*) {
  flex: 1;
  min-width: 0;
  min-height: 2.75rem;
}
:global(html.dark .notice) {
  border-color: #e9e2d0;
  background: #1c1a26;
  color: #f4efe2;
}
:global(html.dark .notice .notice__title--yes) {
  color: #4ade80;
}
:global(html.dark .notice .notice__title--no) {
  color: #f87171;
}
:global(html.dark .notice .notice__stars) {
  color: #fbbf24;
}
@keyframes hang {
  from {
    opacity: 0;
    transform: translateY(-1.5rem) rotate(-2deg);
  }
}
@keyframes stamp {
  from {
    opacity: 0;
    transform: scale(2.4);
  }
}
@keyframes star {
  from {
    opacity: 0;
    transform: scale(0);
  }
}
@container (max-height: 21rem) {
  .notice {
    gap: 0.25rem;
    padding: 0.5rem 0.625rem;
    font-size: 0.8125rem;
    line-height: 1.2;
  }
  .notice__title {
    font-size: 1.375rem;
  }
  .notice__title--yes,
  .notice__title--no {
    padding: 0.0625rem 0.5rem;
    border-width: 3px;
    rotate: -2deg;
  }
  .notice__stars {
    font-size: 1.625rem;
  }
}
:global(html.reduce-motion .notice),
:global(html.reduce-motion .notice *) {
  animation: none !important;
}
</style>
