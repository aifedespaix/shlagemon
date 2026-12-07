<script setup lang="ts">
/**
 * Indicateur « déjà possédé » : l'icône Shlagéball du jeu. Anneau arc-en-ciel si le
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
    <span v-if="shiny" class="rainbow" aria-hidden="true" />
    <img
      src="/items/shlageball/shlageball.webp"
      alt=""
      class="ball-img"
      draggable="false"
    >
    <span v-if="maxed" class="i-carbon-star-filled star" aria-hidden="true" />
  </button>
</template>

<style scoped>
.owned-ball {
  position: relative;
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 22px;
  height: 22px;
  cursor: help;
}
.owned-ball::after {
  content: '';
  position: absolute;
  inset: -8px;
}
.owned-ball:focus-visible {
  outline: 3px solid rgb(var(--brand-solid));
  outline-offset: 2px;
  border-radius: 50%;
}
.ball-img {
  position: relative;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.rainbow {
  position: absolute;
  inset: -2px;
  border-radius: 50%;
  background: conic-gradient(#ef4444, #f59e0b, #22c55e, #3b82f6, #a855f7, #ef4444);
}
.shiny .ball-img {
  inset: 0;
  transform: scale(0.88);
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
