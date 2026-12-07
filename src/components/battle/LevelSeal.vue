<script setup lang="ts">
import type { DifficultyEstimate } from '~/utils/battleDifficulty'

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

function escape(text: string) {
  return text.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
}

function seconds(value: number) {
  return Number.isFinite(value)
    ? t('components.battle.LevelSeal.seconds', {
        n: value < 10
          ? value.toFixed(1)
          : Math.round(value),
      })
    : t('components.battle.LevelSeal.never')
}

function row(name: string, value: string) {
  return `<div style="margin-top:2px"><b>${escape(name)}</b> ${escape(value)}</div>`
}

const tooltip = computed(() => {
  const head = `<div style="font-weight:800">${escape(t('components.battle.LevelSeal.level', { n: props.level }))}</div>`
  const d = props.difficulty
  if (!d)
    return { html: true, content: `<div style="text-align:left">${head}</div>` }
  const clicks = d.clicksNeeded === null
    ? t('components.battle.LevelSeal.clicksCannot')
    : d.clicksNeeded === 0
      ? t('components.battle.LevelSeal.clicksNone')
      : t('components.battle.LevelSeal.clicksValue', { n: d.clicksNeeded })
  return {
    html: true,
    content: `<div style="max-width:230px;text-align:left">${head}
      <div style="margin-top:3px"><b>${escape(label.value)}</b> : ${escape(t(`components.battle.LevelSeal.summary.${d.level}`))}</div>
      ${row(t('components.battle.LevelSeal.win'), seconds(d.secondsToWin))}
      ${row(t('components.battle.LevelSeal.lose'), seconds(d.secondsToLose))}
      ${row(t('components.battle.LevelSeal.clicks'), clicks)}</div>`,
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
  position: relative;
  display: grid;
  flex: none;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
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
  inset: -6px;
}
.seal:focus-visible {
  outline: 3px solid rgb(var(--brand-solid));
  outline-offset: 2px;
}
.seal small {
  font-size: 7px;
  font-weight: 700;
  letter-spacing: 0.05em;
}
.seal b {
  font-size: 12px;
  margin-top: -2px;
}
/* Pastille d'alerte : dans le coin haut-gauche, loin de la ball et du bouton détails. */
.flag {
  position: absolute;
  top: -5px;
  left: -5px;
  width: 14px;
  height: 14px;
  padding: 1px;
  border-radius: 50%;
  box-sizing: border-box;
  background: var(--sc-glass-strong, #fff);
  color: var(--sc-danger, #7f1d1d);
  box-shadow: 0 0 0 1px var(--sc-type-edge, rgba(15, 23, 42, 0.25));
}
</style>
