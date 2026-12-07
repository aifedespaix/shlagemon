<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'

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
}>(), {
  barKind: 'none',
  barValue: 0,
  barLabel: '',
  statusLabel: '',
  statusKind: 'new',
  owned: null,
  reaction: 'damage',
  reactionKey: 0,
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
      ? '#0f766e'
      : props.barValue >= 15
        ? '#14b8a6'
        : '#7dd3c8'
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
          <span class="seal" :class="{ pop: reaction === 'xp' && activeReaction === 'xp' }">
            <small>{{ t('components.battle.InfoCard.levelShort') }}</small>
            <b>{{ mon.lvl }}</b>
          </span>
          <span class="name" :class="{ 'shiny-text': mon.isShiny }">{{ t(mon.base.name) }}</span>
          <span v-if="barKind === 'capture'" class="aside" :style="{ color: barColor }" aria-hidden="true">{{ Math.round(barValue) }}&nbsp;%</span>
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
  background: rgba(255, 255, 255, 0.82);
  backdrop-filter: blur(8px);
  box-shadow:
    0 2px 10px rgba(15, 23, 42, 0.18),
    inset 0 0 0 1px color-mix(in srgb, var(--type) 35%, white);
  color: #0f172a;
  transition: box-shadow 0.2s ease;
}
:global(.dark) .info-card {
  background: rgba(255, 255, 255, 0.8);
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
  background: var(--type);
  color: #fff;
  font-size: 16px;
  box-shadow:
    0 0 0 2px #fff,
    0 2px 6px rgba(15, 23, 42, 0.35);
  transition: transform 0.15s ease;
}
.info-dot:hover {
  transform: scale(1.12);
}
.info-dot:focus-visible {
  outline: 3px solid #14b8a6;
  outline-offset: 2px;
}
.gauge {
  position: relative;
  height: 9px;
  background: color-mix(in srgb, var(--gauge) 14%, white);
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
  background: color-mix(in srgb, var(--gauge) 40%, white);
  transition: width 0.9s ease 0.25s;
}
.tick {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: rgba(255, 255, 255, 0.7);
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
.seal {
  display: grid;
  flex: none;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--type);
  color: #fff;
  line-height: 1;
  text-shadow: 0 1px 1px rgba(0, 0, 0, 0.35);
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
  color: #475569;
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
  background: #dcfce7;
  color: #166534;
}
.chip-active {
  background: #dbeafe;
  color: #1e40af;
}
.chip-gold {
  background: #fef3c7;
  color: #92400e;
}
.fine {
  position: relative;
  height: 5px;
  background: color-mix(in srgb, var(--type) 14%, #e2e8f0);
}
.fine-fill {
  height: 100%;
  transition: width 0.4s ease;
}
.fine.locked {
  height: 14px;
  background: repeating-linear-gradient(135deg, #e2e8f0 0 6px, #cbd5e1 6px 12px);
}
.fine.kind-locked-badge {
  background: repeating-linear-gradient(135deg, #fee2e2 0 6px, #fecaca 6px 12px);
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
  color: #334155;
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
  --react: #14b8a6;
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
  box-shadow:
    0 2px 10px rgba(15, 23, 42, 0.18),
    0 0 0 2px #ef4444;
}
.react-crit {
  animation: card-shake 0.35s ease;
  box-shadow:
    0 2px 10px rgba(15, 23, 42, 0.18),
    0 0 0 2px #f59e0b;
}
.react-heal {
  box-shadow:
    0 2px 10px rgba(15, 23, 42, 0.18),
    0 0 0 2px #22c55e;
}
.react-xp {
  box-shadow:
    0 2px 10px rgba(15, 23, 42, 0.18),
    0 0 0 2px #8b5cf6;
}
.react-capture {
  box-shadow:
    0 2px 10px rgba(15, 23, 42, 0.18),
    0 0 0 2px #14b8a6;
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
