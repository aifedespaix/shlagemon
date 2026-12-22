<script setup lang="ts">
import { AUTO_MAX_TOTAL, autoChainMax, totalLevels } from '~/utils/autoShooter'

/**
 * Tableau de bord du champ d'astéroïdes : une seule barre basse et translucide.
 * De gauche à droite : la récolte, le tireur auto, la chaîne, la surcharge et les combats.
 * Sur un écran étroit, elle passe sur deux rangées.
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
const chainShown = computed(() => (Math.round(shooter.multiplier * 10) / 10).toLocaleString('fr-FR'))
/** La couleur chauffe quand la chaîne approche de son plafond. */
const chainClass = computed(() => {
  const max = autoChainMax(shooter.levels.chain)
  const part = max > 0
    ? (shooter.multiplier - 1) / max
    : 0
  if (part >= 0.9)
    return 'text-amber-300'
  if (part >= 0.5)
    return 'text-orange-300'
  return 'text-cyan-200'
})
const surchargeReady = computed(() => props.surchargeSeconds <= 0 && !props.paused)
const surchargeWait = computed(() => props.surchargeSeconds > 99
  ? `${Math.ceil(props.surchargeSeconds / 60)} min`
  : `${props.surchargeSeconds} s`)
const fightsOn = computed({
  get: () => !laboratory.fightsDisabled,
  set: on => (laboratory.fightsDisabled = !on),
})
</script>

<template>
  <div class="cockpit" data-cockpit @pointerdown.stop>
    <div class="cockpit-bar rounded-2xl bg-slate-950/45 p-1.5 text-slate-50 ring-1 ring-white/15">
      <div class="area-purse flex items-center gap-1.5 px-2" :aria-label="t(`${k}.purse`)">
        <span class="i-carbon-diamond-outline shrink-0 text-violet-300" aria-hidden="true" />
        <span class="text-lg font-bold tabular-nums">{{ fmt(Math.floor(game.shlagpur)) }}</span>
        <span
          v-if="shooter.lastGain > 0"
          :key="shotCount"
          class="chain-pop cockpit-gain text-sm text-amber-200 font-semibold tabular-nums"
        >+{{ fmt(shooter.lastGain) }}</span>
      </div>

      <div class="area-auto min-w-0 flex items-center gap-1">
        <button
          type="button"
          role="switch"
          class="cockpit-control min-w-0"
          :aria-checked="shooter.enabled"
          @click="shooter.enabled = !shooter.enabled"
        >
          <span class="cockpit-switch" :class="shooter.enabled ? 'is-on' : ''" aria-hidden="true" />
          <span class="min-w-0 flex flex-col text-left leading-tight">
            <span class="truncate text-sm font-semibold">{{ t(`${k}.auto`) }}</span>
            <span class="truncate text-xs text-slate-300">{{ shooter.enabled ? t(`${k}.autoOn`, { n: fmt(Math.round(shooter.perMinute)) }) : t(`${k}.off`) }}</span>
          </span>
        </button>
        <button type="button" class="cockpit-control bg-white/10" :aria-label="t(`${k}.upgradeLabel`, { n: total, max: AUTO_MAX_TOTAL })" @click="emit('upgrade')">
          <span class="i-carbon-upgrade text-lg text-brand-300" aria-hidden="true" />
          <span class="cockpit-word text-sm font-semibold">{{ t(`${k}.upgrade`) }}</span>
          <span class="text-xs text-slate-300 tabular-nums">{{ total }}/{{ AUTO_MAX_TOTAL }}</span>
        </button>
      </div>

      <div class="area-chain flex flex-col items-center justify-center gap-1 px-2">
        <span :key="chainShown" class="chain-pop text-2xl font-bold leading-none tabular-nums" :class="chainClass">×{{ chainShown }}</span>
        <span
          class="relative h-1.5 w-full overflow-hidden rounded-full bg-white/15"
          role="progressbar"
          :aria-label="t(`${k}.nextShot`)"
          :aria-valuenow="Math.round(shotRatio * 100)"
          aria-valuemin="0"
          aria-valuemax="100"
        >
          <span
            v-if="shooter.enabled && !paused"
            class="block h-full rounded-full bg-cyan-300"
            :style="{ width: `${shotRatio * 100}%`, transition: shotRatio < 0.05 ? 'none' : 'width 260ms linear' }"
          />
          <span v-if="shotCount > 0" :key="shotCount" class="shot-flash absolute inset-0 bg-white" />
        </span>
      </div>

      <button
        type="button"
        class="area-surcharge cockpit-control justify-center"
        :class="shooter.surchargeUnlocked && surchargeReady ? 'bg-brand text-brand-on' : 'bg-white/10 text-slate-300'"
        :disabled="!shooter.surchargeUnlocked || !surchargeReady"
        @click="emit('surcharge')"
      >
        <span class="text-lg" :class="shooter.surchargeUnlocked ? 'i-carbon-flash-filled' : 'i-carbon-locked'" aria-hidden="true" />
        <span class="flex flex-col text-left leading-tight">
          <span class="text-sm font-semibold">{{ t(`${k}.surcharge`) }}</span>
          <span class="text-xs tabular-nums opacity-90">{{ !shooter.surchargeUnlocked ? t(`${k}.surchargeLocked`) : surchargeSeconds > 0 ? surchargeWait : paused ? t(`${k}.paused`) : t(`${k}.surchargeReady`) }}</span>
        </span>
      </button>

      <button
        type="button"
        role="switch"
        class="area-fights cockpit-control"
        :aria-checked="fightsOn"
        @click="fightsOn = !fightsOn"
      >
        <span class="cockpit-switch" :class="fightsOn ? 'is-on' : ''" aria-hidden="true" />
        <span class="min-w-0 flex flex-col text-left leading-tight">
          <span class="truncate text-sm font-semibold">{{ t(`${k}.fights`) }}</span>
          <span class="truncate text-xs text-slate-300">{{ fightsOn ? t(`${k}.fightsOn`) : t(`${k}.fightsOff`) }}</span>
        </span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.cockpit {
  container-type: inline-size;
}
/* Écran étroit : récolte, chaîne et surcharge en haut, interrupteurs en bas. */
.cockpit-bar {
  display: grid;
  grid-template-columns: repeat(12, minmax(0, 1fr));
  grid-template-areas:
    'purse purse purse purse purse chain chain chain surch surch surch surch'
    'gun gun gun gun gun gun gun gun fight fight fight fight';
  align-items: stretch;
  gap: 0.375rem;
}
.area-purse {
  grid-area: purse;
}
.area-auto {
  grid-area: gun;
}
.area-chain {
  grid-area: chain;
}
.area-surcharge {
  grid-area: surch;
}
.area-fights {
  grid-area: fight;
}
.cockpit-control {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 2.75rem;
  padding: 0 0.625rem;
  border-radius: 0.625rem;
  transition: background-color 0.14s ease;
}
.cockpit-control:disabled {
  cursor: not-allowed;
}
.cockpit-control:focus-visible {
  outline: 2px solid rgb(var(--brand-300));
  outline-offset: 1px;
}
@media (hover: hover) {
  .cockpit-control:hover:not(:disabled) {
    background-color: rgb(255 255 255 / 0.18);
  }
  .cockpit-control.bg-brand:hover:not(:disabled) {
    background-color: rgb(var(--brand-solid));
    filter: brightness(1.12);
  }
}
.cockpit-switch {
  position: relative;
  flex: none;
  width: 2rem;
  height: 1.125rem;
  border-radius: 9999px;
  background: rgb(255 255 255 / 0.25);
  transition: background-color 0.16s ease;
}
.cockpit-switch::after {
  content: '';
  position: absolute;
  top: 0.125rem;
  left: 0.125rem;
  width: 0.875rem;
  height: 0.875rem;
  border-radius: 9999px;
  background: #fff;
  transition: transform 0.16s ease;
}
.cockpit-switch.is-on {
  background: rgb(var(--brand-solid));
}
.cockpit-switch.is-on::after {
  transform: translateX(0.875rem);
}
.cockpit-word,
.cockpit-gain {
  display: none;
}
@container (min-width: 46rem) {
  .cockpit-bar {
    grid-template-columns: minmax(7rem, 1fr) auto minmax(6.5rem, 9rem) auto auto;
    grid-template-areas: 'purse gun chain surch fight';
  }
}
@container (min-width: 58rem) {
  .cockpit-word,
  .cockpit-gain {
    display: inline;
  }
}
.chain-pop {
  animation: chain-pop 260ms ease-out;
}
@keyframes chain-pop {
  from {
    transform: scale(1.3);
  }
  to {
    transform: scale(1);
  }
}
.shot-flash {
  opacity: 0;
  animation: shot-flash 450ms ease-out;
}
@keyframes shot-flash {
  from {
    opacity: 0.95;
  }
  to {
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .chain-pop,
  .shot-flash {
    animation-duration: 1ms;
  }
}
</style>
