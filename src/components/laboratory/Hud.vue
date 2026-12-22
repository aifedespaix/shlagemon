<script setup lang="ts">
interface LaboratoryHudProps {
  progress?: number
  threshold?: number
  ready?: boolean
  /** Le viseur est sur un astéroïde : le point central devient rouge. */
  onTarget?: boolean
  /** Bonus armé pour le prochain tir. */
  bonus?: 'nuke' | 'hole' | null
  /** Annonce d'événement affichée un instant. */
  eventLabel?: string
  /** Coque du vaisseau mère de 0 à 1 (null : aucun vaisseau mère). */
  hullRatio?: number | null
  /** Lignes du butin d'un vaisseau mère détruit. */
  loot?: string[]
  /** Taurus le plus proche : position écran (-1..1) et distance. */
  relicMarker?: { x: number, y: number, distance: number } | null
  /** Tir frénétique : secondes restantes (0 : inactif), part restante et rafale déjà lancée. */
  frenzySeconds?: number
  frenzyRatio?: number
  frenzyHeld?: boolean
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
}

const props = withDefaults(defineProps<LaboratoryHudProps>(), {
  progress: 0,
  threshold: 0,
  ready: false,
  onTarget: false,
  bonus: null,
  eventLabel: '',
  hullRatio: null,
  loot: () => [],
  relicMarker: null,
  frenzySeconds: 0,
  frenzyRatio: 0,
  frenzyHeld: false,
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
})

const wavePercentage = computed(() => props.waveTarget > 0
  ? Math.min(100, (props.waveKills / props.waveTarget) * 100)
  : 0)

const { t, n } = useI18n()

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
  <div class="pointer-events-none absolute inset-0 select-none text-cyan-300/70">
    <div aria-hidden="true" class="absolute inset-0">
      <div class="absolute inset-x-0 top-0 h-24 from-cyan-400/10 via-cyan-300/5 to-transparent bg-gradient-to-b" />
      <div class="absolute inset-x-0 bottom-0 h-28 from-cyan-400/10 via-cyan-300/5 to-transparent bg-gradient-to-t" />

      <div class="absolute inset-y-0 left-0 w-20 from-cyan-400/8 via-cyan-300/4 to-transparent bg-gradient-to-r" />
      <div class="absolute inset-y-0 right-0 w-20 from-cyan-400/8 via-cyan-300/4 to-transparent bg-gradient-to-l" />

      <div class="absolute inset-0">
        <div class="absolute left-8 top-10 h-10 w-24 border-b border-l border-cyan-400/30" />
        <div class="absolute right-8 top-10 h-10 w-24 border-b border-r border-cyan-400/30" />
        <div class="absolute bottom-10 left-8 h-10 w-24 border-r border-t border-cyan-400/30" />
        <div class="absolute bottom-10 right-8 h-10 w-24 border-l border-t border-cyan-400/30" />
      </div>

      <div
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

      <div class="absolute inset-0">
        <div class="absolute left-1/4 top-12 h-16 w-px from-cyan-200/40 via-cyan-200/10 to-transparent bg-gradient-to-b" />
        <div class="absolute right-1/4 top-12 h-16 w-px from-cyan-200/40 via-cyan-200/10 to-transparent bg-gradient-to-b" />
        <div class="absolute bottom-12 left-1/4 h-16 w-px from-transparent via-cyan-200/10 to-cyan-200/40 bg-gradient-to-b" />
        <div class="absolute bottom-12 right-1/4 h-16 w-px from-transparent via-cyan-200/10 to-cyan-200/40 bg-gradient-to-b" />
      </div>
    </div>

    <div class="absolute inset-x-0 top-14 flex flex-col items-center gap-2 px-4">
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

    <!-- Tir frénétique : cadre lumineux sur tout l'écran, bien plus fort en rafale. -->
    <div
      v-if="frenzySeconds > 0"
      class="pointer-events-none absolute inset-0 transition-shadow duration-300 motion-safe:animate-pulse"
      :class="[
        frenzyHeld ? 'shadow-[inset_0_0_110px_26px_rgba(251,146,60,0.62)]' : 'shadow-[inset_0_0_90px_18px_rgba(34,211,238,0.5)]',
      ]"
      aria-hidden="true"
    />

    <!-- Pile d'annonces au centre : événement, coque, bonus armé, tir frénétique. Rien ne se superpose. -->
    <div class="pointer-events-none absolute left-1/2 top-24 max-w-[92%] flex flex-col items-center gap-2 -translate-x-1/2">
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
          class="flex items-center gap-3 rounded-full px-4 py-1.5 shadow-lg ring-2 backdrop-blur"
          :class="frenzyHeld ? 'bg-orange-950/80 ring-orange-400 text-orange-100' : 'bg-cyan-950/80 ring-cyan-300 text-cyan-100'"
        >
          <span class="text-2xl font-black leading-none tabular-nums">{{ frenzySeconds }}</span>
          <span class="flex flex-col leading-tight">
            <span class="text-sm font-black tracking-[0.2em] uppercase">{{ t('components.panel.Laboratory.frenzy.title') }}</span>
            <span class="text-[11px] font-semibold" :class="frenzyHeld ? 'text-orange-200' : 'text-cyan-200 motion-safe:animate-pulse'">
              {{ frenzyHeld ? t('components.panel.Laboratory.frenzy.firing') : t('components.panel.Laboratory.frenzy.hold') }}
            </span>
          </span>
        </div>
        <div class="h-1.5 w-56 overflow-hidden rounded-full bg-white/15">
          <div class="h-full rounded-full transition-[width] duration-200" :class="frenzyHeld ? 'bg-orange-400' : 'bg-cyan-300'" :style="{ width: `${frenzyRatio * 100}%` }" />
        </div>
        <span class="rounded bg-slate-950/60 px-2 py-0.5 text-[11px] text-white/80">{{ t('components.panel.Laboratory.frenzy.safe') }}</span>
      </div>
      <div v-else-if="frenzyCooldown > 0" class="rounded-full bg-slate-950/60 px-3 py-0.5 text-[11px] text-white/70">
        {{ t('components.panel.Laboratory.frenzy.cooldown', { seconds: frenzyCooldown }) }}
      </div>
      <div v-else class="rounded-full bg-amber-950/60 px-3 py-0.5 text-[11px] text-amber-200">
        {{ t('components.panel.Laboratory.frenzy.ready') }}
      </div>
    </div>

    <!-- Butin d'un vaisseau mère. -->
    <div
      v-if="loot.length"
      class="pointer-events-none absolute left-1/2 top-1/2 min-w-56 flex flex-col items-center gap-2 border-2 border-amber-300 rounded-2xl bg-slate-950/85 px-6 py-4 text-center shadow-2xl backdrop-blur -translate-x-1/2 -translate-y-1/2"
      role="status"
    >
      <span class="text-lg text-amber-200 font-black tracking-[0.25em] uppercase">{{ t('components.panel.Laboratory.events.loot') }}</span>
      <ul class="flex flex-col gap-1 text-sm text-white font-semibold">
        <li v-for="entry in loot" :key="entry" class="rounded-full bg-white/10 px-3 py-0.5">
          {{ entry }}
        </li>
      </ul>
    </div>

    <div
      v-if="combo >= 2"
      class="absolute bottom-[7.5rem] left-3 flex flex-col items-start gap-1 text-cyan-50 sm:bottom-16"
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
