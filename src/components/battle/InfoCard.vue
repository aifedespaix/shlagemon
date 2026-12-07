<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import type { DifficultyEstimate } from '~/utils/battleDifficulty'

/** Réaction visuelle de la carte à un évènement de combat. */
export type InfoCardReaction = 'damage' | 'crit' | 'heal' | 'xp' | 'capture'

/** Variante de la fine barre du bas (XP du joueur, capture de l'ennemi, verrous). */
export type InfoCardBarKind = 'xp' | 'capture' | 'locked-badge' | 'locked-trainer' | 'none'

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
  /** Meilleur exemplaire déjà possédé de l'espèce : affiche une ball à la place d'un texte. */
  owned?: { shiny: boolean, rarity: number } | null
  /** Dernier évènement : relancé à chaque changement de `reactionKey`. */
  reaction?: InfoCardReaction
  reactionKey?: number
  /** Difficulté du combat (carte ennemie) : colore le sceau de niveau. */
  difficulty?: DifficultyEstimate | null
}>(), {
  barKind: 'none',
  barValue: 0,
  barLabel: '',
  statusLabel: '',
  statusKind: 'new',
  owned: null,
  reaction: 'damage',
  reactionKey: 0,
  difficulty: null,
})

const { t } = useI18n()
const openInfo = useInfoAction(toRef(props, 'mon'), computed(() => props.side === 'player'))
const typeColor = computed(() => props.mon.base.types[0]?.color ?? '#94a3b8')
const percent = computed(() => props.maxHp > 0
  ? Math.max(0, Math.min(100, props.hp / props.maxHp * 100))
  : 0)
const low = computed(() => percent.value > 0 && percent.value < 25)

const barColor = computed(() => {
  switch (props.barKind) {
    case 'xp': return '#8b5cf6'
    case 'capture': return props.barValue >= 40
      ? 'rgb(var(--brand-700))'
      : props.barValue >= 15
        ? 'rgb(var(--brand-500))'
        : 'rgb(var(--brand-300))'
    case 'locked-badge': return '#dc2626'
    default: return '#94a3b8'
  }
})

const locked = computed(() => props.barKind === 'locked-badge' || props.barKind === 'locked-trainer')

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
    reactionTimer = setTimeout(() => (activeReaction.value = null), 520)
  })
})
onBeforeUnmount(() => clearTimeout(reactionTimer))
</script>

<template>
  <div
    class="info-card"
    :class="[`side-${side}`, activeReaction ? `react-${activeReaction}` : '']"
    :style="{ '--type': typeColor, '--gauge': color }"
  >
    <div class="clip">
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
        <div class="row">
          <BattleLevelSeal
            :class="{ pop: reaction === 'xp' && activeReaction === 'xp' }"
            :level="mon.lvl"
            :color="typeColor"
            :difficulty="difficulty"
          />
          <span class="name" :class="{ 'shiny-text': mon.isShiny }">{{ t(mon.base.name) }}</span>
          <span v-if="barKind === 'capture'" class="aside" aria-hidden="true">{{ Math.round(barValue) }}&nbsp;%</span>
        </div>
        <div class="row chips">
          <ShlagemonTypeIcon v-for="type in mon.base.types" :key="type.id" :value="type" />
          <ShlagemonOwnedBall v-if="owned" :shiny="owned.shiny" :rarity="owned.rarity" />
          <span v-if="statusLabel" class="chip" :class="`chip-${statusKind}`">{{ statusLabel }}</span>
          <span class="hp">
            <small>{{ t('components.battle.InfoCard.hp') }}</small>
            <b><UiAnimatedNumber :value="hp" />/{{ maxHp.toLocaleString() }}</b>
          </span>
        </div>
      </div>

      <div
        v-if="barKind !== 'none'"
        class="fine"
        :class="{ locked, [`kind-${barKind}`]: true }"
        role="progressbar"
        :aria-label="barLabel"
        :aria-valuemin="0"
        :aria-valuemax="100"
        :aria-valuenow="Math.round(barValue)"
      >
        <div v-if="!locked" class="fine-fill" :style="{ width: `${barValue}%`, background: barColor }" />
        <span v-if="barLabel" class="fine-label">
          <i v-if="locked" class="i-carbon-locked" />{{ barLabel }}
        </span>
      </div>
    </div>
    <!-- Pastille « détails » qui dépasse du coin bas droit de la carte. -->
    <button
      v-tooltip="t('components.battle.Shlagemon.infoTooltip')"
      type="button"
      class="info-dot"
      :aria-label="t('components.battle.Shlagemon.infoTooltip')"
      @click.stop="openInfo"
    >
      <span class="i-carbon-information-filled" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped>
.info-card {
  --card-w: 208px;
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
.side-player {
  --edge: #3b82f6;
}
.clip {
  overflow: hidden;
  border-radius: 14px;
}
.info-dot {
  position: absolute;
  right: -7px;
  bottom: -9px;
  z-index: 2;
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--type) 70%, #0f172a);
  color: #fff;
  font-size: 16px;
  box-shadow:
    0 0 0 2px var(--sc-ring),
    0 2px 6px rgba(15, 23, 42, 0.35);
  transition: transform 0.15s ease;
}
.info-dot:hover {
  transform: scale(1.12);
}
.info-dot:focus-visible {
  outline: 3px solid rgb(var(--brand-solid));
  outline-offset: 2px;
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
  padding: 6px 8px 7px;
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
  overflow: hidden;
  font-weight: 800;
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.aside {
  margin-left: auto;
  flex: none;
  font-size: 11px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: var(--sc-accent-ink);
}
.hp {
  display: flex;
  align-items: baseline;
  gap: 3px;
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}
.hp small {
  font-size: 9px;
  font-weight: 700;
  color: var(--sc-fg-muted);
}
.hp b {
  font-size: 13px;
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
.fine.locked {
  height: 14px;
  background: repeating-linear-gradient(135deg, var(--sc-stripe-a) 0 6px, var(--sc-stripe-b) 6px 12px);
}
.fine.kind-locked-badge {
  background: repeating-linear-gradient(135deg, var(--sc-stripe-red-a) 0 6px, var(--sc-stripe-red-b) 6px 12px);
}
.fine.kind-locked-badge .fine-label {
  color: var(--sc-stripe-red-fg);
}
.fine-label {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  font-size: 9px;
  font-weight: 800;
  color: var(--sc-stripe-fg);
}
.fine:not(.locked) .fine-label {
  display: none;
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

@container scene (max-width: 380px) {
  .info-card {
    --card-w: 180px;
  }
}
@container scene (min-width: 700px) {
  .info-card {
    --card-w: 290px;
  }
  .name {
    font-size: 16px;
  }
  .hp b {
    font-size: 15px;
  }
  .body {
    padding: 8px 10px 9px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .gauge-trail,
  .gauge-fill,
  .fine-fill {
    transition: none;
  }
  .gauge-fill.low,
  [class*='react-'],
  .seal.pop {
    animation: none;
  }
}
</style>
