<script setup lang="ts">
import type { ActiveEffect } from '~/type/effect'
import type { DexShlagemon } from '~/type/shlagemon'
import type { DifficultyEstimate } from '~/utils/battleDifficulty'
import type { CaptureState } from '~/utils/captureProgress'
import type { CardExit } from '~/utils/cardMotion'
import { playCardEnter, playCardExit } from '~/utils/cardMotion'
import { looksShiny } from '~/utils/shiny'

/** Réaction visuelle de la carte à un évènement de combat. */
export type InfoCardReaction = 'damage' | 'crit' | 'heal' | 'xp' | 'capture' | 'potion-heal' | 'potion-hit'

/** Variante de la fine barre du bas (XP du joueur). La capture vit dans le slot `extension`. */
export type InfoCardBarKind = 'xp' | 'none'

/** Possession de l'espèce affichée : meilleur exemplaire du Shlagédex, ou jamais capturée. */
export type InfoCardOwnership
  = | { owned: false }
    | { owned: true, shiny: boolean, rarity: number, level: number, count: number, after?: { rarity: number, level: number } }

const props = withDefaults(defineProps<{
  /** Côté de la carte : couleur de jauge et alignement. */
  side: 'player' | 'enemy'
  mon: DexShlagemon
  hp: number
  maxHp: number
  /** Couleur de la jauge de PV. */
  color: string
  /** Variante de la barre fine du bas. */
  barKind?: InfoCardBarKind
  /** Remplissage 0–100 de la barre fine. */
  barValue?: number
  /** Texte accessible/visible pour la barre (ex. « Capture 24 % »). */
  barLabel?: string
  /** Pastille de statut : possédé, nouveau, actif… */
  statusLabel?: string
  statusKind?: 'new' | 'active' | 'gold'
  /**
   * Possession de l'espèce (combats où la capture est possible) : ball en couleur
   * si possédée, ball grise en contour sinon. Rien quand `null`.
   */
  ownership?: InfoCardOwnership | null
  /** Dernier évènement : relancé à chaque changement de `reactionKey`. */
  reaction?: InfoCardReaction
  reactionKey?: number
  /** Difficulté du combat (carte ennemie) : colore le sceau de niveau. */
  difficulty?: DifficultyEstimate | null
  /** Tentative de capture en cours : le panneau de progression recouvre la jauge et les puces. */
  capture?: CaptureState | null
  /** Potions passives actives (carte du joueur) : pastilles à fond progressif. */
  effects?: ActiveEffect[]
  /** Effets des objets lancés (filet, couvercle…) : icône et courte valeur. */
  tags?: { id: string, icon: string, value: string, label: string }[]
  /** La carte vit avec son Shlagémon : elle entre, tombe au K.O. ou part dans la ball. */
  animated?: boolean
  /** Raison du départ de la carte ; elle reste cachée tant qu'elle est donnée. */
  exit?: CardExit | null
  /** Zone de la ball qui aspire la carte à la capture. */
  suckTarget?: HTMLElement | null
}>(), {
  animated: false,
  exit: null,
  suckTarget: null,
  barKind: 'none',
  tags: () => [],
  barValue: 0,
  barLabel: '',
  statusLabel: '',
  statusKind: 'new',
  ownership: null,
  reaction: 'damage',
  reactionKey: 0,
  difficulty: null,
  capture: null,
  effects: () => [],
})

const { t } = useI18n()
// Objet équipé : seulement pour le joueur, à l'emplacement de la pastille de capture adverse.
const heldItemRef = useHeldItem(toRef(props, 'mon'))
const heldItem = computed(() => props.side === 'player'
  ? heldItemRef.value
  : null)
const heldLabel = computed(() => heldItem.value
  ? t('components.battle.InfoCard.heldItem', {
      name: t(heldItem.value.name),
    })
  : '')
const openInfo = useInfoAction(
  toRef(props, 'mon'),
  computed(() => props.side === 'player'),
  () => ({ hp: props.hp, maxHp: props.maxHp }),
)
const typeColor = computed(() => props.mon.base.types[0]?.color ?? '#94a3b8')
const percent = computed(() => props.maxHp > 0
  ? Math.max(0, Math.min(100, props.hp / props.maxHp * 100))
  : 0)
const low = computed(() => percent.value > 0 && percent.value < 25)
/** Notre Shlagémon à bout : la carte bat comme un cœur. */
const critical = computed(() => props.side === 'player' && percent.value > 0 && percent.value < 20)

/** Classe de réaction, retirée après l'animation puis rejouée à chaque clé. */
const activeReaction = ref<InfoCardReaction | null>(null)
let reactionTimer: ReturnType<typeof setTimeout> | undefined
watch(() => props.reactionKey, (next, prev) => {
  if (next === prev || !next)
    return
  activeReaction.value = null
  nextTick(() => {
    activeReaction.value = props.reaction
    clearTimeout(reactionTimer)
    reactionTimer = setTimeout(() => (activeReaction.value = null), props.reaction.startsWith('potion')
      ? 1200
      : 520)
  })
})
onBeforeUnmount(() => clearTimeout(reactionTimer))

const cardEl = ref<HTMLElement | null>(null)
const direction = computed(() => props.side === 'enemy'
  ? 1
  : -1)
/** Après un changement de Shlagémon, l'ancien sprite s'efface d'abord (0,3 s) avant que le nouveau n'arrive. */
const SWAP_DELAY_MS = 380
onMounted(() => {
  if (props.animated && !props.exit && cardEl.value)
    playCardEnter(cardEl.value, direction.value, 120)
})
watch(() => [props.mon.id, props.exit] as const, ([id, exit], [oldId, oldExit]) => {
  const el = cardEl.value
  if (!props.animated || !el)
    return
  if (exit) {
    if (exit !== oldExit)
      playCardExit(el, exit, direction.value, props.suckTarget)
  }
  else if (oldExit || id !== oldId) {
    playCardEnter(el, direction.value, id === oldId
      ? 120
      : SWAP_DELAY_MS)
  }
}, { flush: 'post' })
</script>

<template>
  <div
    ref="cardEl"
    class="info-card"
    :class="[{ gone: !!exit, critical }, `side-${side}`, activeReaction ? `react-${activeReaction}` : '', { 'has-extension': !!$slots.extension, 'capture-on': !!capture, 'capture-ok': capture?.phase === 'caught', 'capture-ko': capture?.phase === 'escape' }]"
    :style="{ '--type': typeColor, '--gauge': color }"
  >
    <div class="main">
      <!-- Pointe pleine de la couleur du camp : prolonge le contour vers le sprite (ennemi → droite, joueur → gauche). -->
      <i class="pointer" aria-hidden="true" />
      <div class="clip">
        <!-- Ligne du nom : pleine largeur à côté de l'onglet de niveau, sur 2 lignes au plus. -->
        <div class="head">
          <BattleLevelSeal
            :class="{ pop: reaction === 'xp' && activeReaction === 'xp' }"
            :level="mon.lvl"
            :side="side"
            :difficulty="difficulty"
            :rarity="mon.rarity"
          />
          <span class="name" :class="{ 'shiny-text': looksShiny(mon) }">{{ t(mon.base.name) }}</span>
          <ShlagemonOwnedBall
            v-if="ownership"
            class="owned"
            v-bind="ownership"
          />
          <button
            v-if="heldItem"
            v-tooltip="heldLabel"
            type="button"
            class="held"
            :aria-label="heldLabel"
            @click.stop
          >
            <BattleMonHeldItemIcon :item="heldItem" tooltip="" class="held-icon" />
          </button>
          <button
            v-tooltip="t('components.battle.Shlagemon.infoTooltip')"
            type="button"
            class="info-dot"
            :aria-label="t('components.battle.Shlagemon.infoTooltip')"
            @click.stop="openInfo"
          >
            <span class="i-carbon-information" aria-hidden="true" />
          </button>
        </div>

        <!-- Pendant la capture, la jauge et les PV restent en place mais masqués : le
             panneau les recouvre, la carte garde donc exactement la même taille. -->
        <div class="vitals">
          <div
            class="gauge"
            role="progressbar"
            :aria-label="t('components.battle.InfoCard.hp')"
            :aria-valuemin="0"
            :aria-valuemax="maxHp"
            :aria-valuenow="hp"
          >
            <div class="gauge-trail" :style="{ width: `${percent}%` }" />
            <div class="gauge-fill" :class="{ low }" :style="{ width: `${percent}%` }" />
            <i class="tick" style="left: 25%" />
            <i class="tick" style="left: 50%" />
            <i class="tick" style="left: 75%" />
          </div>

          <div class="body">
            <span class="hp">
              <small>{{ t('components.battle.InfoCard.hp') }}</small>
              <b><UiAnimatedNumber :value="hp" />/<UiNum :value="maxHp" /></b>
            </span>
            <div class="row chips">
              <ShlagemonTypeIcon v-for="type in mon.base.types" :key="type.id" :value="type" />
              <span v-if="statusLabel" class="chip" :class="`chip-${statusKind}`">{{ statusLabel }}</span>
              <span v-for="tag in tags" :key="tag.id" v-tooltip="tag.label" class="throw-tag" :aria-label="tag.label">
                <span :class="tag.icon" aria-hidden="true" />{{ tag.value }}
              </span>
            </div>
            <BattleEffectChips v-if="effects.length" :effects="effects" />
          </div>
          <BattleCaptureProgress v-if="capture" class="capture-panel" :state="capture" />
        </div>

        <div
          v-if="barKind !== 'none'"
          class="fine"
          role="progressbar"
          :aria-label="barLabel"
          :aria-valuemin="0"
          :aria-valuemax="100"
          :aria-valuenow="Math.round(barValue)"
        >
          <div class="fine-fill" :style="{ width: `${barValue}%` }" />
        </div>
      </div>
    </div>
    <!-- Extension : prolonge la carte vers le bas (ex. capture d'un sauvage), dans le même contour. -->
    <div v-if="$slots.extension" class="extension">
      <slot name="extension" />
    </div>
  </div>
</template>

<style scoped>
.throw-tag {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  border-radius: 99px;
  border: 1px solid var(--sc-divider);
  padding: 0 6px 0 3px;
  font-size: 10px;
  font-weight: 800;
  line-height: 16px;
  white-space: nowrap;
}
.info-card {
  --card-w: 208px;
  --seal-w: 34px;
  --seal-h: 37px;
  position: relative;
  width: var(--card-w);
  border-radius: 14px;
  background: var(--sc-glass);
  backdrop-filter: blur(8px);
  /* Contour fixe : rouge pour l'ennemi, bleu pour le joueur (comme les jauges de PV).
     Les réactions ne le modifient jamais. */
  --edge: #3b82f6;
  box-shadow:
    var(--sc-shadow),
    0 0 0 2px var(--edge);
  color: var(--sc-fg);
}
.side-enemy {
  --edge: #ef4444;
}
/* Retour en forme entre deux combats : la jauge monte assez lentement pour se voir. */
.react-heal .gauge-fill,
.react-heal .gauge-trail {
  transition: width 0.6s ease-out;
}
/* Carte partie (K.O., capture) : l'animation de sortie se joue par-dessus cet état. */
.info-card.gone {
  opacity: 0;
  pointer-events: none;
}
.info-card.gone * {
  pointer-events: none;
}
.side-player {
  --edge: #3b82f6;
}
/* Capture en cours : le contour passe à la couleur principale, gris si la balle a cédé. */
.side-enemy.capture-on {
  --edge: rgb(var(--brand-solid));
}
.side-enemy.capture-ko {
  --edge: var(--sc-fail);
}
.info-card {
  transition: box-shadow 0.25s ease;
}
.main {
  position: relative;
}
.pointer {
  --ptr-d: 7px;
  --ptr-h: 14px;
  position: absolute;
  z-index: 3;
  top: 50%;
  width: calc(var(--ptr-d) + 3px);
  height: var(--ptr-h);
  margin-top: calc(var(--ptr-h) / -2);
  background: var(--edge);
  pointer-events: none;
}
/* Base recouvrant le contour de 2 px, pour qu'il se prolonge sans couture. */
.side-enemy .pointer {
  left: calc(100% - 1px);
  clip-path: polygon(0 0, 100% 50%, 0 100%);
}
.side-player .pointer {
  right: calc(100% - 1px);
  clip-path: polygon(100% 0, 0 50%, 100% 100%);
  /* Onglet de niveau à gauche : la pointe descend sous lui, sur la partie droite du bord. */
  top: calc(100% - 21px);
  margin-top: calc(var(--ptr-h) / -2);
}
.clip {
  position: relative;
  overflow: hidden;
  border-radius: 14px;
}
.has-extension .clip {
  border-radius: 14px 14px 0 0;
}
.extension {
  overflow: hidden;
  border-radius: 0 0 14px 14px;
}
.info-dot {
  position: relative;
  display: grid;
  flex: none;
  place-items: center;
  width: 20px;
  height: 20px;
  border-radius: 6px;
  color: var(--sc-fg-muted);
  font-size: 17px;
  transition: color 0.15s ease;
}
.info-dot::after {
  content: '';
  position: absolute;
  inset: -6px;
}
.info-dot:hover {
  color: var(--sc-fg);
}
.info-dot:focus-visible {
  outline: 3px solid rgb(var(--brand-solid));
  outline-offset: 1px;
}
.head .owned {
  width: 18px;
  height: 18px;
}
/* Objet équipé : même gabarit que la pastille de capture adverse, cible tactile élargie. */
.held {
  position: relative;
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 18px;
  height: 18px;
  cursor: help;
}
.held::after {
  content: '';
  position: absolute;
  inset: -8px;
}
.held:focus-visible {
  outline: 3px solid rgb(var(--brand-solid));
  outline-offset: 2px;
  border-radius: 50%;
}
.held-icon {
  width: 100%;
  height: 100%;
}
.head {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: var(--seal-h);
  padding: 3px 8px 3px calc(var(--seal-w) + 6px);
}
.vitals {
  position: relative;
}
.capture-on .gauge,
.capture-on .body {
  visibility: hidden;
}
.capture-panel {
  position: absolute;
  inset: 0;
}
.gauge {
  position: relative;
  height: 9px;
  background: color-mix(in srgb, var(--gauge) 18%, var(--sc-track-base));
}
.gauge-fill,
.gauge-trail {
  position: absolute;
  inset: 0 auto 0 0;
}
.gauge-fill {
  background: var(--gauge);
  transition: width 0.25s ease;
}
.gauge-fill.low {
  background: #ea580c;
  animation: low-blink 0.9s steps(2, jump-none) infinite;
}
.gauge-trail {
  background: color-mix(in srgb, var(--gauge) 45%, var(--sc-track-base));
  transition: width 0.9s ease 0.25s;
}
.tick {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--sc-tick);
}
.body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 3px 8px 6px;
}
.row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.chips {
  gap: 4px;
}
.seal.pop {
  animation: seal-pop 0.5s ease;
}
.name {
  flex: 1;
  min-width: 0;
  font-weight: 800;
  font-size: 14px;
  line-height: 1.15;
  /* Nom entier : retour à la ligne (2 lignes max), jamais de « … » sauf nom démesuré. */
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
}
.hp {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 3px;
  font-variant-numeric: tabular-nums;
}
.hp small {
  font-size: 9px;
  font-weight: 700;
  color: var(--sc-fg-muted);
}
.hp b {
  font-size: 11px;
  font-weight: 700;
}
.chip {
  border-radius: 999px;
  padding: 0 6px;
  font-size: 9px;
  font-weight: 800;
  line-height: 16px;
  letter-spacing: 0.04em;
  white-space: nowrap;
}
.chip-new {
  background: var(--sc-chip-new-bg);
  color: var(--sc-chip-new-fg);
}
.chip-active {
  background: var(--sc-chip-active-bg);
  color: var(--sc-chip-active-fg);
}
.chip-gold {
  background: var(--sc-chip-gold-bg);
  color: var(--sc-chip-gold-fg);
}
.fine {
  position: relative;
  height: 5px;
  background: color-mix(in srgb, var(--type) 14%, var(--sc-fine-track));
}
.fine-fill {
  height: 100%;
  transition: width 0.4s ease;
}
.fine-fill {
  background: #8b5cf6;
}

/* Sous 20 % de PV : un halo rouge en double battement, sans toucher aux réactions. */
.info-card.critical::before {
  content: '';
  position: absolute;
  inset: -2px;
  border-radius: 16px;
  box-shadow:
    0 0 0 3px #ef4444,
    0 0 14px 4px rgb(239 68 68 / 0.6);
  pointer-events: none;
  animation: heartbeat 0.9s ease-out infinite;
}
@keyframes heartbeat {
  0%,
  30%,
  100% {
    opacity: 0.15;
  }
  10%,
  40% {
    opacity: 1;
  }
}
html.reduce-motion .info-card.critical::before {
  animation: none;
  opacity: 0.8;
}

.info-card::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 1;
  border-radius: 14px;
  background: var(--react, transparent);
  opacity: 0;
  pointer-events: none;
}
[class*='react-']::after {
  animation: react-tint 0.52s ease-out;
}
.react-damage {
  --react: #ef4444;
}
.react-crit {
  --react: #f59e0b;
}
.react-heal {
  --react: #22c55e;
}
.react-xp {
  --react: #8b5cf6;
}
.react-potion-heal {
  --react: #22c55e;
  animation: card-pulse 0.6s ease-out;
}
.react-potion-hit {
  --react: #ef4444;
  animation: card-shake 0.45s ease 2;
}
.react-potion-heal .gauge-fill,
.react-potion-hit .gauge-fill {
  animation: gauge-flash 1.1s ease-out;
}
.react-potion-heal .gauge,
.react-potion-hit .gauge {
  outline: 2px solid var(--react);
  outline-offset: 1px;
  animation: gauge-ring 1.1s ease-out forwards;
}
.react-potion-heal .hp b,
.react-potion-hit .hp b {
  color: var(--react);
}
@keyframes card-pulse {
  40% {
    transform: scale(1.05);
  }
}
@keyframes gauge-flash {
  0%,
  40% {
    filter: brightness(2.2) saturate(1.4);
  }
  100% {
    filter: none;
  }
}
@keyframes gauge-ring {
  100% {
    outline-color: transparent;
  }
}
.react-capture {
  --react: rgb(var(--brand-solid));
}
@keyframes react-tint {
  0% {
    opacity: 0.55;
  }
  100% {
    opacity: 0;
  }
}
.react-damage {
  animation: card-shake 0.3s ease;
}
.react-crit {
  animation: card-shake 0.35s ease;
}

@keyframes low-blink {
  50% {
    opacity: 0.55;
  }
}
@keyframes seal-pop {
  50% {
    transform: scale(1.25);
  }
}
@keyframes card-shake {
  25% {
    transform: translateX(-3px);
  }
  75% {
    transform: translateX(3px);
  }
}

@container scene (max-width: 699px) {
  /* Densité « réduite » : nom, jauge, PV ; la ligne des pastilles disparaît. */
  .chips {
    display: none;
  }
}
@container scene (max-width: 380px) {
  .info-card {
    --card-w: 200px;
  }
}
@container scene (min-width: 700px) {
  .info-card {
    --card-w: 290px;
  }
  .info-card {
    --seal-w: 40px;
    --seal-h: 40px;
  }
  .pointer {
    --ptr-d: 10px;
    --ptr-h: 20px;
  }
  .side-player .pointer {
    top: calc((var(--seal-h) + 100% - 14px) / 2);
  }
  .name {
    font-size: 16px;
  }
  .head .owned,
  .held {
    width: 22px;
    height: 22px;
  }
  .hp b {
    font-size: 12px;
  }
  .head {
    padding-right: 10px;
    padding-left: calc(var(--seal-w) + 8px);
  }
  .body {
    padding: 4px 10px 8px;
  }
}
html.reduce-motion .gauge-trail,
html.reduce-motion .gauge-fill,
html.reduce-motion .fine-fill {
  transition: none;
}
html.reduce-motion .gauge-fill.low,
html.reduce-motion [class*='react-'],
html.reduce-motion .seal.pop {
  animation: none;
}
</style>
