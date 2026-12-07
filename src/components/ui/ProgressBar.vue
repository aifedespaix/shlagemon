<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

/** === Props ============================================================= */
interface Props {
  /** Valeur actuelle. */
  value: number
  /** Valeur max (>= 0). */
  max: number
  /** Classe de couleur UnoCSS (fallback si ni xp ni rainbow). */
  color?: string
  /** Thème XP (dégradé + flux). */
  xp?: boolean
  /** Thème rainbow. */
  rainbow?: boolean
  /** Réduit les animations (préfère un suivi instantané). */
  reduceMotion?: boolean
  /**
   * Constante de temps (ms) du lissage vers la cible.
   * Plus petit = plus réactif. 160–320ms est souvent agréable.
   */
  responseMs?: number
  /** Durée (ms) du pulse “gain”. */
  pulseMs?: number
  /**
   * Traînée de dégâts : la barre descend instantanément et la portion perdue
   * reste visible un court instant (claire) avant de s'effacer.
   */
  trail?: boolean
  /** Barre fine (4px) à la teinte violette, pour l'XP compacte en combat. */
  thin?: boolean
}
const props = withDefaults(defineProps<Props>(), {
  color: 'bg-blue-800',
  xp: false,
  rainbow: false,
  reduceMotion: false,
  responseMs: 220,
  pulseMs: 400,
  trail: false,
  thin: false,
})

/** Préférence globale (système ou réglage d’accessibilité), combinée à la prop. */
const globalReduced = useReducedMotion()
const reduced = computed<boolean>(() => props.reduceMotion || globalReduced.value)

/** === Helpers =========================================================== */
function clamp01(x: number): number {
  return x < 0
    ? 0
    : x > 1
      ? 1
      : x
}

/** === Cibles & affichage =============================================== */
const clampedMax = computed<number>(() => Math.max(0, props.max))
const targetScale = computed<number>(() => {
  if (clampedMax.value === 0)
    return 0
  return clamp01(props.value / clampedMax.value)
})

/** Affiché (suivi lissé temps-continu, spam-proof) */
const displayScale = ref<number>(targetScale.value)

/** Traînée de dégâts (cf. prop `trail`) : portion perdue, affichée en retard. */
const ghostScale = ref<number>(targetScale.value)
/** Délai (ms) pendant lequel la traînée reste figée après un coup. */
const TRAIL_HOLD_MS = 300
let ghostHoldUntil = 0

/** === rAF loop (unique) ================================================ */
let rafId: number | null = null
let lastTs = 0

function step(ts: number) {
  if (lastTs === 0)
    lastTs = ts
  const dt = ts - lastTs
  lastTs = ts

  const desired = targetScale.value

  if (reduced.value) {
    // Pas d’anim : on colle instantanément à la cible
    displayScale.value = desired
  }
  else if (props.trail && desired < displayScale.value) {
    // Avec traînée : la barre principale encaisse le coup immédiatement
    displayScale.value = desired
  }
  else {
    const tau = Math.max(60, props.responseMs) // borne basse pour stabilité

    if (desired < displayScale.value) {
      // Décroissance linéaire pour atteindre rapidement 0 sans traînée
      const speed = dt / tau
      displayScale.value = Math.max(desired, displayScale.value - speed)
    }
    else {
      // Lissage exponentiel pour les augmentations (anti-overshoot)
      const gain = 1 - Math.exp(-dt / tau)
      displayScale.value = clamp01(displayScale.value + (desired - displayScale.value) * gain)
    }
  }

  // Continue tant qu’on n’est pas “suffisamment proche” ; sinon la boucle
  // s’arrête (aucun travail au repos) et sera relancée au prochain changement.
  if (!props.trail || reduced.value || ghostScale.value < displayScale.value) {
    ghostScale.value = displayScale.value
  }
  else if (ts >= ghostHoldUntil && ghostScale.value > displayScale.value) {
    const tau = Math.max(60, props.responseMs)
    ghostScale.value = Math.max(displayScale.value, ghostScale.value - dt / tau)
  }

  const epsilon = 0.001
  if (Math.abs(displayScale.value - desired) > epsilon || ghostScale.value - displayScale.value > epsilon) {
    rafId = requestAnimationFrame(step)
  }
  else {
    displayScale.value = desired // snap final
    ghostScale.value = desired
    rafId = null
  }
}

function ensureLoop() {
  if (rafId == null) {
    lastTs = 0
    rafId = requestAnimationFrame(step)
  }
}
onMounted(ensureLoop)

onBeforeUnmount(() => {
  if (rafId != null)
    cancelAnimationFrame(rafId)
  rafId = null
})

/** Relance la boucle dès que la cible change (elle s’arrête au repos). */
watch(targetScale, (next, prev) => {
  // Chaque nouveau coup fige la traînée un instant (coups enchaînés = une seule traînée)
  if (props.trail && next < prev) {
    ghostHoldUntil = (typeof performance !== 'undefined'
      ? performance.now()
      : Date.now()) + TRAIL_HOLD_MS
  }
  ensureLoop()
})

/** Redémarrer la boucle si quelque chose change structurellement */
watch([
  reduced,
  () => props.responseMs,
], () => {
  if (rafId != null)
    cancelAnimationFrame(rafId)
  rafId = null
  ensureLoop()
})

/** === Pulse (gain uniquement) ========================================== */
const pulseOn = ref<boolean>(false)
let pulseTimer: number | null = null
const PULSE_COALESCE_MS = 80

function triggerPulse() {
  pulseOn.value = !pulseOn.value // alterne l’animation-name
}

watch(
  () => props.value,
  (val, old) => {
    // Pulse seulement sur augmentation ET si thème le permet
    if ((props.xp || props.rainbow) && val > old) {
      if (pulseTimer != null)
        window.clearTimeout(pulseTimer)
      pulseTimer = window.setTimeout(() => {
        triggerPulse()
        pulseTimer = null
      }, PULSE_COALESCE_MS)
    }
  },
)

onBeforeUnmount(() => {
  if (pulseTimer != null) {
    window.clearTimeout(pulseTimer)
    pulseTimer = null
  }
})

/** === Classes visuelles ================================================= */
const barClass = computed<string>(() => {
  if (props.rainbow)
    return 'rainbow-bar rainbow-aura'
  return props.xp
    ? (props.thin ? 'xp-bar xp-bar-thin' : 'xp-bar')
    : props.color!
})

/** === A11y ============================================================= */
const ariaNow = computed<number>(() => Math.round(props.value))
</script>

<template>
  <div
    class="relative w-full overflow-hidden rounded bg-gray-200 dark:bg-gray-700"
    :class="props.thin ? 'h-1' : 'h-2'"
    role="progressbar"
    :aria-valuemin="0"
    :aria-valuemax="clampedMax"
    :aria-valuenow="ariaNow"
  >
    <!-- Traînée de dégâts, sous la barre principale -->
    <div
      v-if="props.trail"
      class="absolute inset-0 bg-amber-200 will-change-transform dark:bg-amber-100/80"
      :style="{
        transform: `scaleX(${ghostScale})`,
        transformOrigin: 'left',
      }"
      aria-hidden="true"
    />

    <!-- Barre principale (transform GPU-friendly) -->
    <div
      class="relative h-full will-change-transform"
      :class="[barClass]"
      :style="{
        transform: `scaleX(${displayScale})`,
        transformOrigin: 'left',
      }"
    />

    <!-- Overlay pulse (séparé du transform) -->
    <div
      class="pointer-events-none absolute inset-0"
      :class="[(props.xp || props.rainbow) ? (pulseOn ? 'pulse-a' : 'pulse-b') : 'no-pulse']"
      :style="{ '--pulse-dur': `${reduced ? Math.min(props.pulseMs, 200) : props.pulseMs}ms` }"
      aria-hidden="true"
    />
  </div>
</template>

<style scoped>
/* ====== Thèmes ========================================================= */
.xp-bar {
  background-image: linear-gradient(90deg, #4ade80, #67e8f9, #4ade80);
  background-size: 200% 100%;
  animation: xp-flow 4s linear infinite;
}
.dark .xp-bar {
  background-image: linear-gradient(90deg, #166534, #0e7490, #166534);
}
.xp-bar-thin {
  background-image: linear-gradient(90deg, #a78bfa, #60a5fa, #a78bfa);
}
.dark .xp-bar-thin {
  background-image: linear-gradient(90deg, #7c3aed, #2563eb, #7c3aed);
}
.rainbow-bar {
  background: linear-gradient(90deg, #ff0000, #ff9900, #ffff00, #00ff00, #00ffff, #3333ff, #ff00cc);
  background-size: 400% 100%;
  animation: rainbow-shift 5s linear infinite;
}
.rainbow-aura {
  box-shadow: 0 0 6px 1px rgba(255, 128, 255, 0.45);
}
.dark .rainbow-aura {
  box-shadow: 0 0 6px 1px rgba(255, 128, 255, 0.25);
}

/* ====== Flux continu optionnel ======================================== */
@keyframes xp-flow {
  from {
    background-position: 0% 0%;
  }
  to {
    background-position: -200% 0%;
  }
}
@keyframes rainbow-shift {
  0% {
    background-position: 0% 50%;
  }
  50% {
    background-position: 100% 50%;
  }
  100% {
    background-position: 0% 50%;
  }
}

/* ====== Pulse de gain (spam-proof) ==================================== */
.pulse-a {
  animation: pulseGainA var(--pulse-dur) ease;
}
.pulse-b {
  animation: pulseGainB var(--pulse-dur) ease;
}
.no-pulse {
  animation: none;
}

@keyframes pulseGainA {
  0% {
    box-shadow: inset 0 0 0 0 rgba(250, 204, 21, 0);
    opacity: 0;
  }
  20% {
    opacity: 1;
    box-shadow: inset 0 0 6px 2px rgba(250, 204, 21, 0.65);
  }
  100% {
    opacity: 0;
    box-shadow: inset 0 0 0 0 rgba(250, 204, 21, 0);
  }
}
@keyframes pulseGainB {
  0% {
    box-shadow: inset 0 0 0 0 rgba(250, 204, 21, 0);
    opacity: 0;
  }
  20% {
    opacity: 1;
    box-shadow: inset 0 0 6px 2px rgba(250, 204, 21, 0.65);
  }
  100% {
    opacity: 0;
    box-shadow: inset 0 0 0 0 rgba(250, 204, 21, 0);
  }
}

/* ====== Perf hints ===================================================== */
div[role='progressbar'] > div:first-child {
  will-change: transform;
  transform: translateZ(0);
}
</style>
