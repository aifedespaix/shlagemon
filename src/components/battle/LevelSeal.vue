<script setup lang="ts">
import type { DifficultyEstimate } from '~/utils/battleDifficulty'
import { buildLevelSealTip } from '~/utils/levelSealTip'

/**
 * Sceau de niveau d'une carte de combat. Fond d'une seule couleur par camp
 * (bleu allié, rouge ennemi). La difficulté n'est plus portée par la couleur :
 * libellé accessible, infobulle détaillée (survol, focus, tap)
 * et pastille d'alerte (⚠ dangereux, ☠ mortel).
 */
const props = defineProps<{
  level: number
  /** Camp : fond bleu pour l'allié, rouge pour l'ennemi. */
  side: 'player' | 'enemy'
  /** Estimation de difficulté : absente pour ton propre Shlagémon. */
  difficulty?: DifficultyEstimate | null
  /** Rareté du Shlagémon : affichée dans l'infobulle, en pastille de la couleur du palier. */
  rarity?: number
}>()

const { t } = useI18n()

const label = computed(() => props.difficulty
  ? t(`components.battle.LevelSeal.difficulty.${props.difficulty.level}`)
  : '')

const ariaLabel = computed(() => props.difficulty
  ? t('components.battle.LevelSeal.hint', {
      n: props.level,
      label: label.value.toLowerCase(),
    })
  : t('components.battle.LevelSeal.hintPlain', { n: props.level }))

function seconds(value: number) {
  return Number.isFinite(value)
    ? t('components.battle.LevelSeal.seconds', {
        n: value < 10
          ? value.toFixed(1)
          : Math.round(value),
      })
    : t('components.battle.LevelSeal.never')
}

const tooltip = computed(() => {
  const d = props.difficulty
  let difficulty
  if (d) {
    const clicks = d.clicksNeeded === null
      ? t('components.battle.LevelSeal.clicksCannot')
      : d.clicksNeeded === 0
        ? t('components.battle.LevelSeal.clicksNone')
        : t('components.battle.LevelSeal.clicksValue', { n: d.clicksNeeded })
    difficulty = {
      level: d.level,
      label: label.value,
      summary: t(`components.battle.LevelSeal.summary.${d.level}`),
      rows: [
        {
          label: t('components.battle.LevelSeal.win'),
          value: seconds(d.secondsToWin),
        },
        {
          label: t('components.battle.LevelSeal.lose'),
          value: seconds(d.secondsToLose),
        },
        {
          label: t('components.battle.LevelSeal.clicks'),
          value: clicks,
        },
      ],
    }
  }
  return {
    html: true,
    popperClass: 'capture-tip',
    content: buildLevelSealTip({
      title: t('components.battle.LevelSeal.level', { n: props.level }),
      rarity: props.rarity === undefined
        ? undefined
        : {
            label: t('components.battle.LevelSeal.rarity'),
            value: props.rarity,
          },
      difficulty,
    }),
  }
})
</script>

<template>
  <button
    v-tooltip="tooltip"
    type="button"
    class="seal"
    :class="[`side-${side}`, difficulty ? `lvl-${difficulty.level}` : '']"
    :aria-label="ariaLabel"
    @click.stop
  >
    <small aria-hidden="true">{{ t('components.battle.InfoCard.levelShort') }}</small>
    <b aria-hidden="true">{{ level }}</b>
    <span v-if="difficulty?.level === 'deadly'" class="flag i-game-icons-skull" aria-hidden="true" />
    <span v-else-if="difficulty?.level === 'dangerous'" class="flag i-carbon-warning-filled" aria-hidden="true" />
  </button>
</template>

<style scoped>
.seal {
  /* Onglet collé au coin haut-gauche de la carte : seul le coin bas-droit est arrondi. */
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
  display: grid;
  place-items: center;
  width: var(--seal-w, 34px);
  height: var(--seal-h, 34px);
  border-radius: 0 0 12px 0;
  background: var(--sc-ally-solid);
  color: #fff;
  line-height: 1;
  text-shadow: 0 1px 1px rgba(0, 0, 0, 0.35);
  cursor: help;
}
.seal.side-enemy {
  background: var(--sc-foe-solid);
}
.seal::after {
  content: '';
  position: absolute;
  inset: 0 -6px -6px 0;
}
.seal:focus-visible {
  outline: 3px solid rgb(var(--brand-solid));
  outline-offset: -3px;
}
.seal small {
  font-size: 8px;
  font-weight: 700;
  letter-spacing: 0.05em;
}
.seal b {
  font-size: 14px;
  margin-top: -1px;
}
/* Alerte : petite icône dans le coin bas-droit de l'onglet, sans pastille supplémentaire. */
.flag {
  position: absolute;
  right: 2px;
  bottom: 2px;
  width: 11px;
  height: 11px;
  color: #fff;
  filter: drop-shadow(0 0 1px rgba(0, 0, 0, 0.6));
}
</style>
