<script setup lang="ts">
import { AUTO_MAX_TOTAL, AUTO_TRACK_IDS, autoChainMax, surchargeCooldownMs, totalLevels } from '~/utils/autoShooter'

/**
 * Instrument de bord, centré entre les deux canons : un cadran en arc (chaîne, prochain tir,
 * récolte), deux ailes symétriques (l'atelier et la surcharge), et un interrupteur de chaque côté
 * (tireur automatique et combats) : au bout des ailes, ou posé dessus sur un écran étroit.
 * Tout ce qui n'est pas un bouton laisse passer les tirs.
 */
const props = defineProps<{
  /** Avancement jusqu'au prochain tir du tireur, de 0 à 1. */
  shotRatio: number
  /** Incrémenté à chaque tir du tireur : relance les animations. */
  shotCount: number
  /** Secondes de recharge de la surcharge (0 : prête). */
  surchargeSeconds: number
  /** Vague en cours : le tireur et la surcharge attendent. */
  paused: boolean
}>()
const emit = defineEmits<{ upgrade: [], surcharge: [] }>()

const { t } = useI18n()
const { fmt } = useNumberFormat()
const game = useGameStore()
const shooter = useAutoShooterStore()
const laboratory = useLaboratoryStore()
const k = 'components.laboratory.Cockpit'

const total = computed(() => totalLevels(shooter.levels))
const maxed = computed(() => total.value >= AUTO_MAX_TOTAL)
/** Une amélioration est à portée de bourse : l'aile gauche s'allume. */
const affordable = computed(() => AUTO_TRACK_IDS.some(id => shooter.canBuy(id)))
const chainShown = computed(() => (Math.round(shooter.multiplier * 10) / 10).toLocaleString('fr-FR'))
const running = computed(() => shooter.enabled && !props.paused)
/** La couleur chauffe quand la chaîne approche de son plafond. */
const heat = computed(() => {
  if (!running.value)
    return '#94a3b8'
  const max = autoChainMax(shooter.levels.chain)
  const part = max > 0
    ? (shooter.multiplier - 1) / max
    : 0
  if (part >= 0.9)
    return '#fcd34d'
  if (part >= 0.5)
    return '#fdba74'
  return '#a5f3fc'
})

const surchargeReady = computed(() => shooter.surchargeUnlocked && props.surchargeSeconds <= 0 && !props.paused)
/** Part de la recharge déjà faite, de 0 à 1. */
const surchargeCharge = computed(() => shooter.surchargeUnlocked
  ? 1 - Math.min(1, (props.surchargeSeconds * 1000) / surchargeCooldownMs(shooter.levels))
  : 0)
const surchargeStatus = computed(() => {
  if (!shooter.surchargeUnlocked)
    return t(`${k}.surchargeLocked`)
  if (props.surchargeSeconds > 0)
    return `${Math.floor(props.surchargeSeconds / 60)}:${String(props.surchargeSeconds % 60).padStart(2, '0')}`
  return props.paused
    ? t(`${k}.paused`)
    : t(`${k}.surchargeReady`)
})
</script>

<template>
  <div class="cockpit pointer-events-none">
    <div class="cockpit-row">
      <LaboratoryToggle
        class="area-auto"
        side="left"
        :on="shooter.enabled"
        :label="t(`${k}.auto`)"
        :short="t(`${k}.autoShort`)"
        :state="shooter.enabled ? t(`${k}.autoOn`, { n: fmt(Math.round(shooter.perMinute)) }) : t(`${k}.autoOff`)"
        @toggle="shooter.enabled = !shooter.enabled"
      />
      <button
        type="button"
        class="wing is-left"
        :class="affordable ? 'is-lit' : ''"
        :aria-label="t(`${k}.upgradeLabel`, { n: total, max: AUTO_MAX_TOTAL })"
        @pointerdown.stop
        @click="emit('upgrade')"
      >
        <span class="wing-plate" aria-hidden="true">
          <span class="wing-fill" :style="{ transform: `scaleX(${total / AUTO_MAX_TOTAL})` }" />
        </span>
        <svg class="wing-edge" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M6 1 H99 L87 99 H1 V28 Z" />
        </svg>
        <span class="wing-text">
          <span class="wing-title">{{ t(`${k}.upgrade`) }}</span>
          <span class="wing-sub"><span class="wing-word">{{ t(`${k}.cannon`) }}</span>{{ maxed ? t(`${k}.maxed`) : `${total}/${AUTO_MAX_TOTAL}` }}</span>
        </span>
        <span class="wing-icon i-carbon-upgrade" aria-hidden="true" />
      </button>

      <div class="dial" :style="{ '--heat': heat }">
        <svg viewBox="0 0 200 104" class="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
          <path d="M10 100 A90 90 0 0 1 190 100" class="dial-glass" />
          <path d="M22 100 A78 78 0 0 1 178 100" class="dial-ticks" pathLength="100" />
          <path d="M10 100 A90 90 0 0 1 190 100" class="dial-track" />
          <path
            v-if="running"
            d="M10 100 A90 90 0 0 1 190 100"
            class="dial-arc"
            pathLength="100"
            :style="{ strokeDashoffset: 100 - shotRatio * 100, transition: shotRatio < 0.05 ? 'none' : 'stroke-dashoffset 260ms linear' }"
          />
          <path v-if="shotCount > 0" :key="shotCount" d="M10 100 A90 90 0 0 1 190 100" class="dial-flash" />
        </svg>
        <span
          class="sr-only"
          role="progressbar"
          :aria-label="t(`${k}.nextShot`)"
          :aria-valuenow="Math.round(shotRatio * 100)"
          aria-valuemin="0"
          aria-valuemax="100"
        />
        <span
          v-if="shooter.lastGain > 0 && shotCount > 0"
          :key="`gain-${shotCount}`"
          class="dial-gain"
          aria-hidden="true"
        >+{{ fmt(shooter.lastGain) }}</span>
        <span class="dial-chain">
          <span :key="chainShown" class="chain-pop inline-block">×{{ chainShown }}</span>
        </span>
        <span class="dial-purse" :aria-label="t(`${k}.purse`, { n: fmt(Math.floor(game.shlagpur)) })">
          <span class="i-game-icons:cut-diamond shrink-0 text-violet-300" aria-hidden="true" />
          {{ fmt(Math.floor(game.shlagpur)) }}
        </span>
      </div>

      <button
        type="button"
        class="wing is-right"
        :class="surchargeReady ? 'is-ready' : ''"
        :disabled="!surchargeReady"
        @pointerdown.stop
        @click="emit('surcharge')"
      >
        <span class="wing-plate" aria-hidden="true">
          <span class="wing-fill" :style="{ transform: `scaleX(${surchargeCharge})` }" />
        </span>
        <svg class="wing-edge" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M94 1 H1 L13 99 H99 V28 Z" />
        </svg>
        <span class="wing-icon" :class="shooter.surchargeUnlocked ? 'i-carbon-flash-filled' : 'i-carbon-locked'" aria-hidden="true" />
        <span class="wing-text">
          <span class="wing-title">{{ t(`${k}.surcharge`) }}</span>
          <span class="wing-sub">{{ surchargeStatus }}</span>
        </span>
      </button>

      <LaboratoryToggle
        class="area-fights"
        side="right"
        :on="!laboratory.fightsDisabled"
        :label="t(`${k}.fights`)"
        :short="t(`${k}.fights`)"
        :state="laboratory.fightsDisabled ? t(`${k}.fightsOff`) : t(`${k}.fightsOn`)"
        @toggle="laboratory.fightsDisabled = !laboratory.fightsDisabled"
      />
    </div>
  </div>
</template>

<style scoped>
.cockpit {
  container-type: inline-size;
  color: #f8fafc;
}
/* Un cadran central fixe et deux ailes de même largeur : l'ensemble reste centré quoi qu'affichent les textes. */
.cockpit-row {
  --dial: 8.25rem;
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 12.5rem) var(--dial) minmax(0, 12.5rem);
  grid-template-areas:
    'auto-switch dial fights'
    'upgrade dial overload';
  align-items: end;
  justify-content: center;
}
/* Ombre douce sous l'instrument : lisible sur un astéroïde clair, sans dessiner de boîte. */
.cockpit-row::before {
  content: '';
  position: absolute;
  inset: -1.5rem -4rem -1rem;
  background: radial-gradient(50% 100% at 50% 100%, rgb(2 6 23 / 0.8), rgb(2 6 23 / 0.45) 55%, transparent);
}

.area-auto {
  grid-area: auto-switch;
}
.area-fights {
  grid-area: fights;
}
.dial {
  position: relative;
  grid-area: dial;
  height: calc(var(--dial) * 0.52);
}
.dial path {
  fill: none;
}
.dial .dial-glass {
  fill: rgb(2 6 23 / 0.5);
}
.dial-track {
  stroke: rgb(165 243 252 / 0.22);
  stroke-width: 5;
}
.dial-ticks {
  stroke: rgb(165 243 252 / 0.4);
  stroke-width: 5;
  stroke-dasharray: 0.6 4.37;
}
.dial-arc {
  stroke: var(--heat);
  stroke-width: 5;
  stroke-dasharray: 100;
  filter: drop-shadow(0 0 5px var(--heat));
}
.dial-flash {
  stroke: #fff;
  stroke-width: 7;
  opacity: 0;
  animation: dial-flash 480ms ease-out;
}
.dial-chain,
.dial-purse,
.dial-gain {
  position: absolute;
  inset-inline: 0;
  text-align: center;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dial-chain {
  bottom: 1.25rem;
  color: var(--heat);
  font-size: 1.625rem;
  font-weight: 800;
  line-height: 1;
}
.dial-purse {
  bottom: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.25rem;
  font-size: 0.875rem;
  font-weight: 700;
  line-height: 1.25rem;
}
.dial-gain {
  bottom: 100%;
  color: #fde68a;
  font-size: 0.875rem;
  font-weight: 700;
  opacity: 0;
  text-shadow: 0 1px 4px rgb(2 6 23);
  animation: dial-gain 1300ms ease-out;
}

.wing {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  height: 3rem;
  pointer-events: auto;
  touch-action: manipulation;
  transition: transform 0.12s ease;
}
.wing.is-left {
  grid-area: upgrade;
  margin-right: -0.375rem;
  padding: 0 1rem 0 0.375rem;
  text-align: right;
}
.wing.is-right {
  grid-area: overload;
  margin-left: -0.375rem;
  padding: 0 0.375rem 0 1rem;
  text-align: left;
}
.wing:active:not(:disabled) {
  transform: scale(0.97);
}
.wing:disabled {
  cursor: not-allowed;
}
.wing:focus-visible {
  outline: 2px solid #a5f3fc;
  outline-offset: 3px;
}
.wing-plate {
  position: absolute;
  inset: 0;
  overflow: hidden;
  background: rgb(15 23 42 / 0.62);
  transition: background-color 0.15s ease;
}
.is-left .wing-plate {
  clip-path: polygon(6% 0, 100% 0, 88% 100%, 0 100%, 0 28%);
}
.is-right .wing-plate {
  clip-path: polygon(94% 0, 0 0, 12% 100%, 100% 100%, 100% 28%);
}
/* Remplissage : niveaux du canon à gauche, recharge à droite, tous deux en partant du cadran. */
.wing-fill {
  position: absolute;
  inset: 0;
  background: rgb(var(--brand-solid) / 0.42);
  transition: transform 0.4s linear;
}
.is-left .wing-fill {
  transform-origin: right;
}
.is-right .wing-fill {
  transform-origin: left;
}
.wing-edge {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.wing-edge path {
  fill: none;
  stroke: rgb(165 243 252 / 0.35);
  stroke-width: 1.5;
  vector-effect: non-scaling-stroke;
}
.is-lit .wing-edge path {
  stroke: #c4b5fd;
}
.is-ready .wing-fill {
  background: rgb(var(--brand-solid));
}
.is-ready .wing-edge path {
  stroke: #fff;
}
.is-ready {
  filter: drop-shadow(0 0 10px rgb(var(--brand-solid) / 0.9));
}
.wing-icon,
.wing-text {
  position: relative;
}
.wing-icon {
  display: none;
  flex: none;
  font-size: 1.25rem;
  color: #a5f3fc;
}
.is-ready .wing-icon {
  color: #fff;
}
.wing-text {
  display: flex;
  min-width: 0;
  flex-direction: column;
  line-height: 1.2;
}
.wing-title {
  font-size: 0.8125rem;
  font-weight: 700;
}
.wing-sub {
  color: #cbd5e1;
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
}
.wing-title,
.wing-sub {
  white-space: nowrap;
}
.wing-word {
  display: none;
}
.is-ready .wing-sub {
  color: #fff;
}
@media (hover: hover) {
  .wing:hover:not(:disabled) .wing-plate {
    background: rgb(51 65 85 / 0.8);
  }
}

@container (min-width: 23rem) {
  .wing-icon {
    display: block;
  }
}
@container (min-width: 40rem) {
  .wing-word {
    display: inline;
    margin-right: 0.3em;
  }
  .cockpit-row {
    --dial: 11.5rem;
  }
  .wing {
    height: 3.5rem;
    gap: 0.75rem;
  }
  .wing.is-left {
    margin-right: -0.625rem;
    padding: 0 2rem 0 1rem;
  }
  .wing.is-right {
    margin-left: -0.625rem;
    padding: 0 1rem 0 2rem;
  }
  .wing-title {
    font-size: 1rem;
  }
  .wing-sub {
    font-size: 0.8125rem;
  }
  .wing-icon {
    font-size: 1.5rem;
  }
  .dial-chain {
    bottom: 1.75rem;
    font-size: 2.25rem;
  }
  .dial-purse {
    font-size: 1.0625rem;
    line-height: 1.5rem;
  }
}
/* Place suffisante : tout tient sur une ligne, les interrupteurs au bout des ailes. */
@container (min-width: 56rem) {
  .cockpit-row {
    grid-template-columns: 10rem 12.5rem var(--dial) 12.5rem 10rem;
    grid-template-areas: 'auto-switch upgrade dial overload fights';
  }
  .area-auto {
    margin-right: 1.25rem;
  }
  .area-fights {
    margin-left: 1.25rem;
  }
}
/* Téléphone couché : on garde le petit cadran pour laisser la place au ciel. */
@media (max-height: 30rem) {
  .cockpit-row {
    --dial: 8.25rem;
  }
  .wing {
    height: 3rem;
  }
  .dial-chain {
    bottom: 1.25rem;
    font-size: 1.625rem;
  }
  .dial-purse {
    font-size: 0.875rem;
    line-height: 1.25rem;
  }
}

.chain-pop {
  animation: chain-pop 260ms ease-out;
}
@keyframes chain-pop {
  from {
    transform: scale(1.25);
  }
  to {
    transform: scale(1);
  }
}
@keyframes dial-flash {
  from {
    opacity: 0.95;
  }
  to {
    opacity: 0;
  }
}
@keyframes dial-gain {
  0% {
    opacity: 0;
    transform: translateY(0.75rem);
  }
  18%,
  60% {
    opacity: 1;
    transform: translateY(-0.125rem);
  }
  100% {
    opacity: 0;
    transform: translateY(-0.75rem);
  }
}
html.reduce-motion .chain-pop,
html.reduce-motion .dial-flash {
  animation: none;
}
html.reduce-motion .wing,
html.reduce-motion .wing-fill {
  transition: none;
}
</style>
