<script setup lang="ts">
import type { EggType } from '~/stores/egg'

/**
 * Œuf illustré, à plat : couleur du type, taches, fissures qui s'ajoutent
 * avec l'avancement et halo qui chauffe. Purement décoratif (aria-hidden).
 */
const props = withDefaults(defineProps<{
  type: EggType
  /** Avancement de l'incubation entre 0 et 1. */
  progress?: number
  ready?: boolean
  /** Œuf de la boîte : pas d'avancement, pas de halo. */
  idle?: boolean
}>(), { progress: 0, ready: false, idle: false })

const COLORS: Partial<Record<string, string>> = {
  feu: '#f97316',
  eau: '#3b82f6',
  plante: '#22c55e',
  electrique: '#eab308',
  psy: '#ec4899',
}

const color = computed(() => COLORS[props.type] ?? '#9ca3af')
/** 0 froid · 1 tiède · 2 chaud · 3 fissuré · 4 prêt. */
const stage = computed(() => {
  if (props.idle)
    return 0
  if (props.ready)
    return 4
  const p = props.progress
  return p > 0.75
    ? 3
    : p > 0.45
      ? 2
      : p > 0.15
        ? 1
        : 0
})
const cracks = computed(() => Math.min(4, stage.value))
const fill = computed(() => props.idle
  ? 0.18
  : 0.2 + Math.min(1, props.progress) * 0.3)
const haloAlpha = ['00', '22', '44', '77', '99'] as const

const CRACKS = [
  'M52 10 L47 24 L56 34 L48 46',
  'M70 44 L60 50 L66 62 L56 68',
  'M22 56 L34 62 L28 74 L40 80 L34 94',
  'M48 46 L38 52 L46 62 L36 72',
]
const SPOTS: ReadonlyArray<readonly [number, number, number]> = [
  [34, 48, 5],
  [62, 40, 4],
  [56, 72, 6],
  [30, 76, 4],
  [70, 64, 3.5],
]
</script>

<template>
  <span class="egg-art" :class="{ 'egg-art--wobble': stage >= 3 }" aria-hidden="true">
    <span
      v-if="stage > 0"
      class="egg-art__halo"
      :style="{ background: `radial-gradient(circle, ${color}${haloAlpha[stage]} 0%, transparent 68%)` }"
    />
    <svg viewBox="0 0 100 108" class="relative block h-full w-full overflow-visible">
      <path
        d="M50 4C73 4 90 40 90 66C90 90 73 104 50 104C27 104 10 90 10 66C10 40 27 4 50 4Z"
        :fill="color"
        :fill-opacity="fill"
        :stroke="color"
        stroke-width="3"
      />
      <circle v-for="(s, i) in SPOTS" :key="i" :cx="s[0]" :cy="s[1]" :r="s[2]" :fill="color" opacity=".55" />
      <path
        v-for="i in cracks"
        :key="i"
        :d="CRACKS[i - 1]"
        fill="none"
        stroke="currentColor"
        stroke-width="2.4"
        stroke-linecap="round"
        stroke-linejoin="round"
        opacity=".8"
      />
    </svg>
  </span>
</template>

<style scoped>
.egg-art {
  position: relative;
  display: inline-block;
  aspect-ratio: 100 / 108;
  transform-origin: 50% 90%;
}
.egg-art__halo {
  position: absolute;
  inset: -12%;
  border-radius: 9999px;
  pointer-events: none;
  animation: egg-halo 2.4s ease-in-out infinite;
}
.egg-art--wobble {
  animation: egg-wobble 1.4s ease-in-out infinite;
}
@keyframes egg-halo {
  0%,
  100% {
    opacity: 0.55;
    transform: scale(1);
  }
  50% {
    opacity: 1;
    transform: scale(1.06);
  }
}
@keyframes egg-wobble {
  0%,
  60%,
  100% {
    transform: rotate(0);
  }
  15% {
    transform: rotate(-5deg);
  }
  30% {
    transform: rotate(4deg);
  }
  45% {
    transform: rotate(-3deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .egg-art__halo,
  .egg-art--wobble {
    animation: none;
  }
}
</style>
