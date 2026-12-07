<script setup lang="ts">
import type { DifficultyEstimate, DifficultyLevel } from '~/utils/battleDifficulty'

/**
 * Sceau de niveau d'une carte de combat. Sur la carte ennemie, sa couleur
 * indique la difficulté du combat contre ton Shlagémon actif. La couleur n'est
 * jamais seule : libellé accessible, infobulle détaillée (survol, focus, tap)
 * et pastille d'alerte (⚠ dangereux, ☠ mortel).
 */
const props = defineProps<{
  level: number
  /** Couleur de repli (type du Shlagémon) quand aucune difficulté n'est donnée. */
  color: string
  /** Estimation de difficulté : absente pour ton propre Shlagémon. */
  difficulty?: DifficultyEstimate | null
}>()

const { t } = useI18n()

/** Fonds plats, légèrement dégradés ; texte blanc ≥ 4,5:1 sur chaque palier. */
const palette: Record<DifficultyLevel, [string, string]> = {
  easy: ['#15803d', '#166534'],
  medium: ['#4d7c0f', '#a16207'],
  hard: ['#c2410c', '#9a3412'],
  dangerous: ['#b91c1c', '#991b1b'],
  deadly: ['#7f1d1d', '#450a0a'],
}

const label = computed(() => props.difficulty
  ? t(`components.battle.LevelSeal.difficulty.${props.difficulty.level}`)
  : '')

const background = computed(() => {
  // Texte blanc : on fonce la couleur du type pour garder le contraste (types clairs).
  if (!props.difficulty)
    return `color-mix(in srgb, ${props.color} 62%, #0f172a)`
  const [from, to] = palette[props.difficulty.level]
  return `linear-gradient(145deg, ${from}, ${to})`
})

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
    :class="difficulty ? `lvl-${difficulty.level}` : ''"
    :style="{ background }"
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
  color: #fff;
  line-height: 1;
  text-shadow: 0 1px 1px rgba(0, 0, 0, 0.35);
  cursor: help;
  transition: background 0.3s ease;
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
@media (prefers-reduced-motion: reduce) {
  .seal {
    transition: none;
  }
}
</style>
