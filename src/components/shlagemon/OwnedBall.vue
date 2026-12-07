<script setup lang="ts">
/**
 * Indicateur « déjà possédé » : une petite ball plate. Arc-en-ciel si le
 * joueur possède l'espèce en shiny, étoile jaune en haut à droite si sa
 * rareté est à 100. Détail dans une infobulle (survol, focus, tap).
 */
const props = defineProps<{
  shiny: boolean
  rarity: number
}>()

const { t } = useI18n()
const maxed = computed(() => props.rarity >= 100)

const summary = computed(() => [
  t('components.shlagemon.OwnedBall.owned'),
  t(props.shiny ? 'components.shlagemon.OwnedBall.shinyYes' : 'components.shlagemon.OwnedBall.shinyNo'),
  t(maxed.value ? 'components.shlagemon.OwnedBall.rarityMax' : 'components.shlagemon.OwnedBall.rarity', { n: props.rarity }),
])
</script>

<template>
  <button
    v-tooltip="{ content: summary.join('<br>'), html: true }"
    type="button"
    class="owned-ball"
    :class="{ shiny, maxed }"
    :aria-label="summary.join(', ')"
    @click.stop
  >
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <defs>
        <linearGradient id="owned-ball-rainbow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#ef4444" />
          <stop offset="0.25" stop-color="#f59e0b" />
          <stop offset="0.5" stop-color="#22c55e" />
          <stop offset="0.75" stop-color="#3b82f6" />
          <stop offset="1" stop-color="#a855f7" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="10" fill="#f8fafc" stroke="#334155" stroke-width="2" />
      <path d="M2 12a10 10 0 0 1 20 0z" :fill="shiny ? 'url(#owned-ball-rainbow)' : '#ef4444'" />
      <path d="M2 12h20" stroke="#334155" stroke-width="2" />
      <circle cx="12" cy="12" r="3.2" fill="#f8fafc" stroke="#334155" stroke-width="2" />
    </svg>
    <span v-if="maxed" class="i-carbon-star-filled star" aria-hidden="true" />
  </button>
</template>

<style scoped>
.owned-ball {
  position: relative;
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 20px;
  height: 20px;
  cursor: help;
}
.owned-ball::after {
  content: '';
  position: absolute;
  inset: -8px;
}
.owned-ball:focus-visible {
  outline: 3px solid #14b8a6;
  outline-offset: 2px;
  border-radius: 50%;
}
.star {
  position: absolute;
  top: -5px;
  right: -6px;
  font-size: 11px;
  color: #facc15;
  filter: drop-shadow(0 0 1px #92400e) drop-shadow(0 0 1px #92400e);
}
</style>
