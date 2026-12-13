<script setup lang="ts">
/**
 * Desktop, map open: round button in the middle of the strip that closes the
 * map and brings the scene back (swords for the fight, a house for the
 * village). It is a little bigger than the strip so it stands out. On hover or
 * focus it opens into a pill with its label, drawn over the HP bars so that
 * nothing around it moves.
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
      <span class="back-label" aria-hidden="true">{{ label }}</span>
    </button>
  </span>
</template>

<style scoped>
/* Fixed footprint: the pill grows over its neighbours without pushing them. */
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
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 3.25rem;
  min-width: 3.25rem;
  padding: 0;
  border-radius: 9999px;
  transform: translate(-50%, -50%);
  color: rgb(var(--brand-on));
  background: rgb(var(--brand-solid));
  box-shadow:
    0 0 0 4px var(--back-ring, #f9fafb),
    0 4px 12px rgb(0 0 0 / 0.3);
  transition:
    padding 0.2s ease,
    transform 0.12s ease;
  -webkit-tap-highlight-color: transparent;
}
.back-icon {
  flex: none;
  width: 1.5rem;
  height: 1.5rem;
}
.back-label {
  max-width: 0;
  overflow: hidden;
  white-space: nowrap;
  font-size: 0.8125rem;
  font-weight: 700;
  transition:
    max-width 0.2s ease,
    margin 0.2s ease;
}
.back-pill:hover,
.back-pill:focus-visible {
  padding: 0 1rem;
}
.back-pill:hover .back-label,
.back-pill:focus-visible .back-label {
  max-width: 11rem;
  margin-left: 0.5rem;
}
.back-pill:active {
  transform: translate(-50%, -50%) scale(0.95);
}
.back-pill:focus-visible {
  outline: 2px solid rgb(var(--brand-solid));
  outline-offset: 6px;
}
@media (prefers-reduced-motion: reduce) {
  .back-pill,
  .back-label {
    transition: none;
  }
}
</style>

<style>
.dark .back-pill {
  --back-ring: #1f2937;
}
html.reduce-motion .back-pill,
html.reduce-motion .back-label {
  transition: none;
}
</style>
