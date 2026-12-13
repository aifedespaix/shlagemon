<script setup lang="ts">
/**
 * Desktop, map open: round button in the middle of the strip that closes the
 * map and brings the scene back (swords for the fight, a house for the
 * village). It is a little bigger than the strip so it stands out and sticks
 * out of it a bit. On hover or focus it only does a small pop; the label
 * lives in the tooltip.
 */
const props = defineProps<{ village?: boolean }>()
const { t } = useI18n()
const layout = useLayoutStore()

const label = computed(() => props.village
  ? t('components.layout.BackToSceneButton.village')
  : t('components.layout.BackToSceneButton.fight'))
const aria = computed(() => props.village
  ? t('components.layout.BackToSceneButton.ariaVillage')
  : t('components.layout.BackToSceneButton.ariaFight'))
</script>

<template>
  <span class="back-slot">
    <button
      v-tooltip="`${label} (${t('components.layout.BackToSceneButton.key')})`"
      type="button"
      class="back-pill"
      :aria-label="aria"
      @click="layout.backToGame()"
    >
      <span :class="village ? 'i-carbon:home' : 'i-mdi:sword-cross'" class="back-icon" aria-hidden="true" />
    </button>
  </span>
</template>

<style scoped>
/* Fixed footprint; the round button is taller than the strip and sticks out of it. */
.back-slot {
  position: relative;
  z-index: 5;
  display: block;
  width: 3.25rem;
  height: 2.75rem;
}
.back-pill {
  position: absolute;
  top: 50%;
  left: 50%;
  display: grid;
  place-items: center;
  width: 3.25rem;
  height: 3.25rem;
  padding: 0;
  border-radius: 9999px;
  transform: translate(-50%, -50%);
  color: rgb(var(--brand-on));
  background: rgb(var(--brand-solid));
  box-shadow:
    0 0 0 4px var(--back-ring, #f9fafb),
    0 4px 12px rgb(0 0 0 / 0.3);
  transition:
    transform 0.18s cubic-bezier(0.3, 1.5, 0.5, 1),
    box-shadow 0.18s ease;
  -webkit-tap-highlight-color: transparent;
}
.back-icon {
  width: 1.5rem;
  height: 1.5rem;
  transition: transform 0.25s cubic-bezier(0.3, 1.5, 0.5, 1);
}
@media (hover: hover) {
  .back-pill:hover {
    transform: translate(-50%, -50%) scale(1.1);
    box-shadow:
      0 0 0 4px var(--back-ring, #f9fafb),
      0 6px 16px rgb(0 0 0 / 0.35);
  }
  .back-pill:hover .back-icon {
    transform: rotate(-12deg) scale(1.08);
  }
}
.back-pill:focus-visible {
  transform: translate(-50%, -50%) scale(1.1);
  outline: 2px solid rgb(var(--brand-solid));
  outline-offset: 6px;
}
.back-pill:active {
  transform: translate(-50%, -50%) scale(0.95);
}
@media (prefers-reduced-motion: reduce) {
  .back-pill,
  .back-icon {
    transition: none;
    transform: translate(-50%, -50%);
  }
  .back-icon {
    transform: none;
  }
}
</style>

<style>
.dark .back-pill {
  --back-ring: #1f2937;
}
html.reduce-motion .back-pill,
html.reduce-motion .back-icon {
  transition: none;
}
html.reduce-motion .back-pill:hover,
html.reduce-motion .back-pill:focus-visible {
  transform: translate(-50%, -50%);
}
html.reduce-motion .back-pill:hover .back-icon {
  transform: none;
}
</style>
