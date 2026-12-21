<script setup lang="ts">
import { buildOwnedBallTip } from '~/utils/ownedBallTip'

/**
 * Indicateur « déjà capturé » : l'icône Shlagéball du jeu.
 *
 * - Espèce possédée : ball en couleur, anneau arc-en-ciel si le joueur l'a en
 *   shiny, étoile jaune si sa rareté est à 100.
 * - Espèce jamais capturée (`owned: false`) : ball grise en contour, avec une
 *   petite étincelle qui signale une nouveauté pour le Shlagédex.
 *
 * Détail dans une infobulle (survol, focus, tap).
 */
const props = withDefaults(defineProps<{
  /** L'espèce est-elle dans le Shlagédex du joueur ? */
  owned?: boolean
  /** Le joueur possède l'espèce en shiny. */
  shiny?: boolean
  /** Rareté de l'exemplaire possédé. */
  rarity?: number
  /** Niveau de l'exemplaire possédé (affiché dans l'infobulle si fourni). */
  level?: number
  /** Nombre de captures cumulées de l'espèce (affiché si supérieur à 1). */
  count?: number
  /** Résultat d'une capture de cet ennemi sur l'exemplaire possédé (doublon qui rapporte quelque chose). */
  after?: { rarity: number, level: number }
}>(), {
  owned: true,
  shiny: false,
  rarity: 1,
  level: undefined,
  count: undefined,
  after: undefined,
})

const { t } = useI18n()
const maxed = computed(() => props.owned && props.rarity >= 100)

const tip = computed(() => buildOwnedBallTip({
  owned: props.owned,
  shiny: props.shiny,
  rarity: props.rarity,
  level: props.level,
  count: props.count,
  after: props.after,
  labels: {
    owned: t('components.shlagemon.OwnedBall.owned'),
    ownedCount: t('components.shlagemon.OwnedBall.ownedCount', { n: props.count ?? 0 }),
    notOwned: t('components.shlagemon.OwnedBall.notOwned'),
    notOwnedHint: t('components.shlagemon.OwnedBall.notOwnedHint'),
    mine: t('components.shlagemon.OwnedBall.mine'),
    afterCapture: t('components.shlagemon.OwnedBall.afterCapture'),
    rarity: t('components.shlagemon.OwnedBall.rarityLabel'),
    rarityMax: t('components.shlagemon.OwnedBall.max'),
    level: t('components.shlagemon.OwnedBall.levelLabel'),
    shiny: t('components.shlagemon.OwnedBall.shinyLabel'),
    notShiny: t('components.shlagemon.OwnedBall.notShiny'),
  },
}))

/** Libellé lu par les lecteurs d'écran (le détail visuel est dans l'infobulle). */
const summary = computed(() => {
  if (!props.owned) {
    return [
      t('components.shlagemon.OwnedBall.notOwned'),
      t('components.shlagemon.OwnedBall.notOwnedHint'),
    ]
  }
  const lines = [
    props.count && props.count > 1
      ? t('components.shlagemon.OwnedBall.ownedCount', { n: props.count })
      : t('components.shlagemon.OwnedBall.owned'),
  ]
  lines.push(`${t('components.shlagemon.OwnedBall.rarityLabel')} ${props.rarity}`)
  if (props.level !== undefined)
    lines.push(`${t('components.shlagemon.OwnedBall.levelLabel')} ${props.level}`)
  if (props.after)
    lines.push(`→ ${props.after.rarity} / ${props.after.level}`)
  return lines
})
</script>

<template>
  <button
    v-tooltip="{ content: tip, html: true, popperClass: 'capture-tip' }"
    type="button"
    class="owned-ball"
    :class="{ shiny: owned && shiny, maxed, missing: !owned }"
    :aria-label="summary.join(', ')"
    @click.stop
  >
    <span v-if="owned && shiny" class="rainbow" aria-hidden="true" />
    <BallIcon class="ball-img" :outline="!owned" />
    <span v-if="maxed" class="i-carbon-star-filled star" aria-hidden="true" />
    <span v-if="!owned" class="spark" aria-hidden="true" />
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
.missing .ball-img {
  color: var(--sc-fg-muted, #64748b);
  opacity: 0.75;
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
/* Étincelle « nouveau » : un point vert qui pulse doucement deux fois, puis reste. */
.spark {
  position: absolute;
  top: -2px;
  right: -3px;
  width: 8px;
  height: 8px;
  border: 1.5px solid var(--sc-ring, #fff);
  border-radius: 50%;
  background: #22c55e;
  animation: spark 1.2s ease-out 2;
}
@keyframes spark {
  0% {
    box-shadow: 0 0 0 0 rgb(34 197 94 / 0.7);
  }
  100% {
    box-shadow: 0 0 0 7px rgb(34 197 94 / 0);
  }
}
@media (prefers-reduced-motion: reduce) {
  .spark {
    animation: none;
  }
}
</style>
