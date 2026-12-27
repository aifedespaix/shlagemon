<script setup lang="ts">
import type { LaboratoryLootEntry } from './LootFeed.vue'

interface LaboratoryHudProps {
  progress?: number
  threshold?: number
  ready?: boolean
  /** Le viseur est sur un astéroïde : le point central devient rouge. */
  onTarget?: boolean
  /** Souris sur les commandes : le viseur s'efface. */
  aimHidden?: boolean
  /** Bonus armé pour le prochain tir. */
  bonus?: 'nuke' | 'hole' | null
  /** Annonce d'événement affichée un instant. */
  eventLabel?: string
  /** Coque du vaisseau mère de 0 à 1 (null : aucun vaisseau mère). */
  hullRatio?: number | null
  /** Gains à faire claquer dans le coin de l'écran. */
  loot?: LaboratoryLootEntry[]
  /** Taurus le plus proche : position écran (-1..1) et distance. */
  relicMarker?: { x: number, y: number, distance: number } | null
  /** Tir frénétique : secondes restantes (0 : inactif), part restante et rafale en cours. */
  frenzySeconds?: number
  frenzyRatio?: number
  frenzyHeld?: boolean
  /** Relances par un doré : à chaque hausse, l'éclat doré se rejoue. */
  frenzyRenews?: number
  /** Jeu au doigt plutôt qu'à la souris. */
  touch?: boolean
  /** Secondes avant que le tir frénétique puisse revenir (0 : prêt, il suffit de détruire un doré). */
  frenzyCooldown?: number
  /** Verrouillage tactile : cible, progression, position (coordonnées normalisées). */
  lockActive?: boolean
  lockFound?: boolean
  lockLocked?: boolean
  lockRatio?: number
  lockX?: number
  lockY?: number
  /** Combats désactivés : la jauge pleine ne lance rien. */
  fightsOff?: boolean
  /** Secondes restantes du signal ouvert (0 : pas de signal ouvert). */
  signalSeconds?: number
  /** Secondes avant la réouverture du signal (0 : pas de signal coupé). */
  signalReturnSeconds?: number
  reward?: number
  combo?: number
  comboMultiplier?: number
  /** Part de la fenêtre de combo restante, de 0 à 1. */
  comboRatio?: number
  waveActive?: boolean
  waveKills?: number
  waveTarget?: number
  waveSeconds?: number
  /** Épreuve d'appeau en cours : astéroïdes détruits sur le total demandé. */
  trial?: { value: number, need: number } | null
}

const props = withDefaults(defineProps<LaboratoryHudProps>(), {
  progress: 0,
  threshold: 0,
  ready: false,
  onTarget: false,
  aimHidden: false,
  bonus: null,
  eventLabel: '',
  hullRatio: null,
  loot: () => [],
  relicMarker: null,
  frenzySeconds: 0,
  frenzyRatio: 0,
  frenzyHeld: false,
  frenzyRenews: 0,
  touch: false,
  frenzyCooldown: 0,
  lockActive: false,
  lockFound: false,
  lockLocked: false,
  lockRatio: 0,
  lockX: 0,
  lockY: 0,
  fightsOff: false,
  signalSeconds: 0,
  signalReturnSeconds: 0,
  reward: 0,
  combo: 0,
  comboMultiplier: 1,
  comboRatio: 0,
  waveActive: false,
  waveKills: 0,
  waveTarget: 0,
  waveSeconds: 0,
  trial: null,
})

const wavePercentage = computed(() => props.waveTarget > 0
  ? Math.min(100, (props.waveKills / props.waveTarget) * 100)
  : 0)

const { t, n } = useI18n()

/** Trois dernières secondes : tout passe au rouge. */
const frenzyEnding = computed(() => props.frenzySeconds > 0 && props.frenzySeconds <= 3)
const frenzyTone = computed(() => frenzyEnding.value
  ? 'ending'
  : props.frenzyHeld ? 'firing' : 'idle')
const FRENZY_PILL = {
  ending: 'bg-red-950/90 ring-red-500 text-red-50',
  firing: 'bg-orange-950/80 ring-orange-400 text-orange-100',
  idle: 'bg-amber-950/85 ring-amber-300 text-amber-100',
}
const FRENZY_BAR = { ending: 'bg-red-500', firing: 'bg-orange-400', idle: 'bg-amber-300' }

const aimPosition = ref({ x: 50, y: 50 })

const safeThreshold = computed(() => Math.max(props.threshold, 1))
const normalizedProgress = computed(() => clamp(props.progress, 0, safeThreshold.value))
const progressPercentage = computed(() => (normalizedProgress.value / safeThreshold.value) * 100)
const remainingPoints = computed(() => Math.max(safeThreshold.value - normalizedProgress.value, 0))

const statusLabel = computed(() => (props.ready
  ? t('components.panel.Laboratory.researchBar.ready')
  : t('components.panel.Laboratory.researchBar.remaining', {
      remaining: n(remainingPoints.value),
    })
))

const roundedProgress = computed(() => Math.round(normalizedProgress.value))
const barWidthStyle = computed(() => `${Math.min(Math.max(progressPercentage.value, 0), 100)}%`)

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function updateAim(position: { x: number, y: number }) {
  aimPosition.value = position
}

defineExpose({ updateAim })
</script>

<template>
  <div class="hud pointer-events-none absolute inset-0 select-none text-cyan-300/70">
    <div aria-hidden="true" class="absolute inset-0">
      <div class="absolute inset-x-0 top-0 h-24 from-cyan-400/10 via-cyan-300/5 to-transparent bg-gradient-to-b" />
      <div class="absolute inset-x-0 bottom-0 h-28 from-cyan-400/10 via-cyan-300/5 to-transparent bg-gradient-to-t" />

      <div class="absolute inset-y-0 left-0 w-20 from-cyan-400/8 via-cyan-300/4 to-transparent bg-gradient-to-r" />
      <div class="absolute inset-y-0 right-0 w-20 from-cyan-400/8 via-cyan-300/4 to-transparent bg-gradient-to-l" />

      <div
        v-show="!aimHidden"
        class="absolute h-28 w-28"
        :style="{
          left: `${aimPosition.x}%`,
          top: `${aimPosition.y}%`,
          transform: 'translate(-50%, -50%)',
        }"
      >
        <div class="absolute inset-0 border border-cyan-300/40 rounded-full" />
        <div class="absolute inset-4 border border-cyan-300/25 rounded-full" />
        <div class="absolute left-1/2 top-0 h-8 w-px bg-cyan-200/60 -translate-x-1/2" />
        <div class="absolute bottom-0 left-1/2 h-8 w-px bg-cyan-200/60 -translate-x-1/2" />
        <div class="absolute left-0 top-1/2 h-px w-8 bg-cyan-200/60 -translate-y-1/2" />
        <div class="absolute right-0 top-1/2 h-px w-8 bg-cyan-200/60 -translate-y-1/2" />
        <div
          class="absolute left-1/2 top-1/2 rounded-full ring-1 -translate-x-1/2 -translate-y-1/2 motion-safe:transition-all motion-safe:duration-75"
          :class="onTarget ? 'h-3 w-3 bg-red-500 ring-white' : 'h-2 w-2 bg-cyan-100/80 ring-transparent'"
          data-aim-dot
        />
      </div>

      <div
        v-show="!aimHidden"
        class="absolute h-44 w-44"
        :style="{
          left: `${aimPosition.x}%`,
          top: `${aimPosition.y}%`,
          transform: 'translate(-50%, -50%)',
        }"
      >
        <div class="absolute inset-0 border border-cyan-300/25 border-dashed" />
        <div class="absolute left-1/2 top-0 h-10 w-px from-transparent via-cyan-200/40 to-transparent bg-gradient-to-b -translate-x-1/2" />
        <div class="absolute bottom-0 left-1/2 h-10 w-px from-transparent via-cyan-200/40 to-transparent bg-gradient-to-b -translate-x-1/2" />
        <div class="absolute left-0 top-1/2 h-px w-10 from-transparent via-cyan-200/40 to-transparent bg-gradient-to-r -translate-y-1/2" />
        <div class="absolute right-0 top-1/2 h-px w-10 from-transparent via-cyan-200/40 to-transparent bg-gradient-to-r -translate-y-1/2" />
      </div>
    </div>

    <div
      v-if="lockActive"
      class="pointer-events-none absolute z-20 flex flex-col items-center -translate-x-1/2 -translate-y-1/2"
      :style="{ left: `${(lockX + 1) * 50}%`, top: `${(1 - lockY) * 50}%` }"
    >
      <svg viewBox="0 0 80 80" class="h-20 w-20" aria-hidden="true">
        <circle cx="40" cy="40" r="32" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="3" />
        <circle
          cx="40" cy="40" r="32" fill="none" stroke-width="4" stroke-linecap="round"
          :stroke="lockLocked ? '#4ade80' : lockFound ? '#fcd34d' : '#94a3b8'"
          :stroke-dasharray="`${lockRatio * 201} 201`"
          transform="rotate(-90 40 40)"
        />
        <circle v-if="lockLocked" cx="40" cy="40" r="5" fill="#4ade80" />
      </svg>
      <span v-if="lockLocked" class="rounded-full bg-slate-950/80 px-2 py-0.5 text-xs text-green-300 font-semibold">{{ t('components.panel.Laboratory.lock.release') }}</span>
    </div>

    <div
      v-if="relicMarker"
      class="pointer-events-none absolute h-16 w-16 border-2 border-fuchsia-400/90 rounded-md -translate-x-1/2 -translate-y-1/2 motion-safe:animate-pulse"
      :style="{ left: `${(relicMarker.x + 1) * 50}%`, top: `${(1 - relicMarker.y) * 50}%` }"
      aria-hidden="true"
    >
      <span class="absolute left-1/2 top-full mt-1 whitespace-nowrap rounded bg-fuchsia-950/80 px-1.5 py-0.5 text-[11px] text-fuchsia-200 font-bold tracking-widest uppercase -translate-x-1/2">
        {{ t('components.panel.Laboratory.relicMarker', { distance: relicMarker.distance }) }}
      </span>
    </div>

    <!-- Tir frénétique : cadre lumineux sur tout l'écran, bien plus fort en rafale, rouge battant à la fin. -->
    <div
      v-if="frenzyEnding"
      :key="`end-${frenzySeconds}`"
      class="frenzy-beat pointer-events-none absolute inset-0"
      aria-hidden="true"
    />
    <div
      v-else-if="frenzySeconds > 0"
      class="pointer-events-none absolute inset-0 transition-shadow duration-300 motion-safe:animate-pulse"
      :class="[
        frenzyHeld ? 'shadow-[inset_0_0_110px_26px_rgba(251,146,60,0.62)]' : 'shadow-[inset_0_0_90px_18px_rgba(34,211,238,0.5)]',
      ]"
      aria-hidden="true"
    />

    <!-- Doré touché en pleine frénésie : éclair et onde dorée. -->
    <div v-if="frenzySeconds > 0 && frenzyRenews > 0" :key="`renew-${frenzyRenews}`" class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true" data-frenzy-renew>
      <div class="renew-flash absolute inset-0" />
      <div class="renew-wave absolute left-1/2 top-1/2" />
      <div class="renew-wave renew-wave-late absolute left-1/2 top-1/2" />
    </div>

    <LaboratoryFrenzyPrompt
      v-if="frenzySeconds > 0 && !frenzyHeld"
      :touch="touch"
      :aim="aimHidden ? null : aimPosition"
    />

    <!-- Une seule colonne centrée : recherche, vague, puis annonces. Rien ne se superpose. -->
    <div class="hud-top absolute inset-x-0 top-0 flex flex-col items-center gap-2 px-4">
      <div class="max-w-md w-full">
        <div class="mb-1 flex items-center justify-between text-[11px] text-cyan-100/90 tracking-wider uppercase">
          <span>{{ t('components.panel.Laboratory.researchBar.title') }}</span>
          <span>{{ ready ? (fightsOff ? t('components.panel.Laboratory.researchBar.fightsOff') : signalReturnSeconds > 0 ? t('components.panel.Laboratory.researchBar.lost', { s: signalReturnSeconds }) : t('components.panel.Laboratory.researchBar.readyWindow', { s: signalSeconds })) : t('components.panel.Laboratory.researchBar.progress', { current: roundedProgress, total: safeThreshold }) }}</span>
        </div>
        <div
          class="relative h-2 w-full overflow-hidden rounded-full bg-cyan-300/15"
          role="progressbar"
          :aria-label="t('components.panel.Laboratory.researchBar.title')"
          aria-valuemin="0"
          :aria-valuemax="safeThreshold"
          :aria-valuenow="roundedProgress"
          :aria-valuetext="statusLabel"
        >
          <div
            class="h-full rounded-full transition-[width] duration-300 ease-out"
            :class="ready ? 'bg-amber-300' : 'bg-cyan-300'"
            :style="{ width: barWidthStyle }"
          />
        </div>
      </div>

      <div v-if="trial" class="rounded-full bg-slate-950/70 px-3 py-1 text-xs text-amber-100 font-semibold tabular-nums" role="status" data-test="appeau-asteroids">
        {{ t('components.panel.Laboratory.appeauTrial', { value: trial.value, need: trial.need }) }}
      </div>

      <div
        v-if="waveActive"
        class="max-w-md w-full border border-amber-300/60 rounded bg-slate-950/70 px-3 py-2 text-amber-100"
        role="status"
      >
        <div class="flex items-center justify-between text-sm font-semibold">
          <span>{{ t('components.panel.Laboratory.wave.title') }}</span>
          <span>{{ t('components.panel.Laboratory.wave.progress', { kills: waveKills, target: waveTarget }) }}</span>
          <span>{{ t('components.panel.Laboratory.wave.seconds', { seconds: waveSeconds }) }}</span>
        </div>
        <div class="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-amber-200/20">
          <div class="h-full rounded-full bg-amber-300 transition-[width] duration-150" :style="{ width: `${wavePercentage}%` }" />
        </div>
      </div>

      <div class="max-w-full flex flex-col items-center gap-2">
        <div
          v-if="eventLabel"
          class="rounded-full bg-slate-950/70 px-4 py-1 text-center text-sm text-white font-bold tracking-widest uppercase motion-safe:animate-pulse"
          role="status"
        >
          {{ eventLabel }}
        </div>

        <div v-if="hullRatio !== null" class="flex flex-col items-center gap-0.5">
          <span class="text-[11px] text-rose-200 font-bold tracking-widest uppercase">{{ t('components.panel.Laboratory.events.hull') }}</span>
          <div class="h-2 w-48 overflow-hidden rounded-full bg-rose-300/20">
            <div class="h-full rounded-full bg-rose-400 transition-[width] duration-150" :style="{ width: `${hullRatio * 100}%` }" />
          </div>
        </div>

        <div v-if="bonus" class="flex flex-col items-center gap-0.5 text-center" aria-live="polite">
          <span class="text-sm font-bold tracking-widest uppercase motion-safe:animate-pulse" :class="bonus === 'nuke' ? 'text-orange-300' : 'text-violet-300'">
            {{ t(`components.panel.Laboratory.bonus.${bonus}`) }}
          </span>
          <span class="text-[11px] text-white/80">{{ t('components.panel.Laboratory.bonus.hint') }}</span>
        </div>

        <div v-if="frenzySeconds > 0" class="flex flex-col items-center gap-1" aria-live="polite">
          <div
            :key="`pill-${frenzyRenews}-${frenzyEnding ? frenzySeconds : ''}`"
            class="flex items-center gap-3 rounded-full px-4 py-1.5 shadow-lg ring-2 backdrop-blur"
            :class="[FRENZY_PILL[frenzyTone], frenzyRenews > 0 || frenzyEnding ? 'frenzy-pop' : '']"
          >
            <span class="text-2xl font-black leading-none tabular-nums">{{ frenzySeconds }}</span>
            <span class="flex flex-col leading-tight">
              <span class="text-sm font-black tracking-[0.2em] uppercase">{{ t('components.panel.Laboratory.frenzy.title') }}</span>
              <span class="text-[11px] font-semibold" :class="frenzyEnding ? 'text-red-200' : frenzyHeld ? 'text-orange-200' : 'text-amber-200'">
                {{ t(`components.panel.Laboratory.frenzy.${frenzyHeld ? 'firing' : touch ? 'holdTouch' : 'holdMouse'}`) }}
              </span>
            </span>
          </div>
          <div class="h-1.5 w-56 overflow-hidden rounded-full bg-white/15">
            <div class="h-full rounded-full transition-[width] duration-200" :class="FRENZY_BAR[frenzyTone]" :style="{ width: `${frenzyRatio * 100}%` }" />
          </div>
          <span v-if="frenzyEnding" :key="frenzySeconds" class="frenzy-count" data-frenzy-count>{{ frenzySeconds }}</span>
          <span v-else-if="frenzyRenews > 0" :key="`label-${frenzyRenews}`" class="frenzy-renewed">{{ t('components.panel.Laboratory.frenzy.renewed') }}</span>
          <span v-else class="rounded bg-slate-950/60 px-2 py-0.5 text-[11px] text-white/80">{{ t('components.panel.Laboratory.frenzy.safe') }}</span>
        </div>
        <div v-else-if="frenzyCooldown > 0" class="hud-hint text-xs text-slate-200">
          {{ t('components.panel.Laboratory.frenzy.cooldown', { seconds: frenzyCooldown }) }}
        </div>
        <div v-else class="hud-hint text-xs text-amber-200">
          {{ t('components.panel.Laboratory.frenzy.ready') }}
        </div>
      </div>
    </div>

    <!-- Butin : dans le coin, jamais sur la visée. -->
    <LaboratoryLootFeed :entries="loot" />

    <div
      v-if="combo >= 2"
      class="hud-combo absolute left-3 flex flex-col items-start gap-1 text-cyan-50"
      aria-live="off"
    >
      <span class="text-2xl font-bold tabular-nums">{{ t('components.panel.Laboratory.combo.label', { count: combo }) }}</span>
      <span class="text-xs text-cyan-200 tracking-widest uppercase">{{ t('components.panel.Laboratory.combo.bonus', { multiplier: comboMultiplier }) }}</span>
      <div class="h-1 w-32 overflow-hidden rounded-full bg-cyan-300/20">
        <div class="h-full rounded-full bg-cyan-300" :style="{ width: `${comboRatio * 100}%` }" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.hud {
  container-type: inline-size;
}
/* Écran étroit : la recherche passe sous les boutons du haut. Écran large : à leur hauteur, au centre. */
.hud-top {
  padding-top: calc(max(0.5rem, env(safe-area-inset-top)) + 3.5rem);
}
.hud-combo {
  bottom: var(--cockpit-clear, 5rem);
}
.hud-hint {
  text-shadow:
    0 1px 4px rgb(2 6 23),
    0 0 2px rgb(2 6 23);
}
.frenzy-beat {
  box-shadow: inset 0 0 90px 28px rgb(239 68 68 / 0.85);
}
/* La bannière s'efface d'elle-même : elle a dit ce qu'elle avait à dire. */
.frenzy-renewed {
  animation: fade-away 400ms ease-in 1.2s forwards;
}
.frenzy-count {
  color: #fecaca;
  font-size: 3.5rem;
  font-weight: 900;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  text-shadow:
    0 0 18px #ef4444,
    0 2px 4px rgb(2 6 23);
}
.frenzy-renewed {
  border-radius: 999px;
  background: #fde047;
  padding: 0.375rem 1.25rem;
  color: #422006;
  font-size: 1.125rem;
  font-weight: 900;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  box-shadow: 0 0 28px rgb(250 204 21 / 0.9);
}
.renew-flash {
  background: radial-gradient(circle, rgb(254 240 138 / 0.15), rgb(250 204 21 / 0.65));
  opacity: 0;
}
.renew-wave {
  width: 12rem;
  height: 12rem;
  margin: -6rem 0 0 -6rem;
  border: 6px solid #fde047;
  border-radius: 50%;
  box-shadow: 0 0 30px #facc15;
  opacity: 0;
}
.frenzy-count {
  animation: count-slam 450ms ease-out;
}
.frenzy-renewed {
  animation:
    count-slam 500ms cubic-bezier(0.2, 1.6, 0.4, 1),
    fade-away 400ms ease-in 1.2s forwards;
}
.frenzy-pop {
  animation: pill-pop 420ms ease-out;
}
.frenzy-beat {
  animation: beat 1s ease-out both;
}
.renew-wave {
  animation: renew-wave 700ms ease-out;
}
.renew-wave-late {
  animation-delay: 130ms;
}
/* L'éclair reste en mouvement réduit : c'est un simple fondu. */
.renew-flash {
  animation: renew-flash 600ms ease-out;
}
@keyframes fade-away {
  to {
    opacity: 0;
  }
}
@keyframes count-slam {
  from {
    opacity: 0;
    transform: scale(2.2);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
@keyframes pill-pop {
  30% {
    transform: scale(1.18);
  }
}
@keyframes beat {
  0% {
    opacity: 1;
  }
  18% {
    opacity: 0.45;
  }
  32% {
    opacity: 0.95;
  }
  100% {
    opacity: 0.5;
  }
}
@keyframes renew-wave {
  from {
    opacity: 1;
    transform: scale(0.2);
  }
  to {
    opacity: 0;
    transform: scale(5);
  }
}
@keyframes renew-flash {
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
}
@container (min-width: 44rem) {
  .hud-top {
    padding-top: max(1rem, env(safe-area-inset-top));
  }
}
@container (min-width: 92rem) {
  /* Le tableau de bord n'occupe que le centre : le combo descend dans le coin. */
  .hud-combo {
    bottom: 1.25rem;
    left: 1.25rem;
  }
}
</style>
