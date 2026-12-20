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

/** Couleurs des paliers : miroir de shlagemon/Rarity.vue. */
function rarityColors(r: number) {
  if (r < 10)
    return ['#d1d5db', '#111827']
  if (r < 50)
    return ['#93c5fd', '#1e3a8a']
  if (r < 75)
    return ['#d8b4fe', '#581c87']
  if (r < 90)
    return ['#6ee7b7', '#064e3b']
  if (r <= 100)
    return ['#fde047', '#713f12']
  return ['#f0abfc', '#701a75']
}

function rarityRow() {
  if (props.rarity === undefined)
    return ''
  const [bg, fg] = rarityColors(props.rarity)
  return `<div style="margin-top:4px;display:flex;align-items:center;gap:6px"><b>${escape(t('components.battle.LevelSeal.rarity'))}</b><span style="background:${bg};color:${fg};border-radius:999px;padding:0 8px;font-weight:800">${props.rarity}</span></div>`
}

function row(name: string, value: string) {
  return `<div style="margin-top:2px"><b>${escape(name)}</b> ${escape(value)}</div>`
}

const tooltip = computed(() => {
  const head = `<div style="font-weight:800">${escape(t('components.battle.LevelSeal.level', { n: props.level }))}</div>`
  const d = props.difficulty
  if (!d)
    return { html: true, content: `<div style="text-align:left">${head}${rarityRow()}</div>` }
  const clicks = d.clicksNeeded === null
    ? t('components.battle.LevelSeal.clicksCannot')
    : d.clicksNeeded === 0
      ? t('components.battle.LevelSeal.clicksNone')
      : t('components.battle.LevelSeal.clicksValue', { n: d.clicksNeeded })
  return {
    html: true,
    content: `<div style="max-width:230px;text-align:left">${head}${rarityRow()}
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
