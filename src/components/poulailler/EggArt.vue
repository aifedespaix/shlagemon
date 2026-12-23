<script setup lang="ts">
import type { EggType } from '~/stores/egg'

/**
 * Œuf illustré, à plat : couleur du type, taches, halo qui chauffe. Chaque tape
 * sur un œuf prêt le secoue, ouvre de nouvelles fissures et fait sauter des
 * éclats de coquille. Purement décoratif (aria-hidden).
 */
const props = withDefaults(defineProps<{
  type: EggType
  /** Avancement de l'incubation entre 0 et 1. */
  progress?: number
  ready?: boolean
  /** Œuf de la boîte : pas d'avancement, pas de halo. */
  idle?: boolean
  /** Tapes déjà données sur l'œuf prêt, et nombre requis pour l'éclosion. */
  taps?: number
  needed?: number
  /** Incrémenté à chaque tape : relance l'animation. */
  shake?: number
  /** Dernière tape : l'œuf éclate dans un éclat. */
  bursting?: boolean
}>(), {
  progress: 0,
  ready: false,
  idle: false,
  taps: 0,
  needed: 3,
  shake: 0,
  bursting: false,
})

const COLORS: Partial<Record<string, string>> = {
  feu: '#f97316',
  eau: '#3b82f6',
  plante: '#22c55e',
  electrique: '#eab308',
  psy: '#ec4899',
}

const CRACKS = [
  'M52 10 L47 24 L56 34 L48 46',
  'M70 44 L60 50 L66 62 L56 68',
  'M22 56 L34 62 L28 74 L40 80 L34 94',
  'M48 46 L38 52 L46 62 L36 72',
  'M72 56 L80 66 L72 74 L78 84',
  'M26 34 L38 38 L34 48',
  'M50 72 L56 82 L46 90 L52 102',
  'M64 14 L62 26 L74 32',
]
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
/**
 * Un œuf prêt garde de la marge : deux fissures au repos, puis chaque tape en
 * ouvre d'autres, jusqu'à la coquille entière fendue.
 */
function crackCount(taps: number): number {
  if (props.ready)
    return 2 + Math.round(Math.min(1, taps / props.needed) * (CRACKS.length - 2))
  return stage.value >= 3
    ? 1
    : 0
}
const cracks = computed(() => props.bursting
  ? CRACKS.length
  : crackCount(props.taps))
/** Fissures ouvertes par la dernière tape : elles se tracent sous les yeux. */
const oldCracks = computed(() => props.bursting
  ? crackCount(props.needed - 1)
  : crackCount(Math.max(0, props.taps - 1)))

const hit = computed(() => props.shake > 0 && props.taps > 0 && !props.bursting)
/** La secousse grossit à mesure que l'œuf cède. */
const force = computed(() => 1 + Math.min(1, props.taps / props.needed))

/** Éclats de coquille : direction (degrés, 0 = droite, -90 = haut). */
const SHARD_ANGLES = [
  -160,
  -35,
  -110,
  -70,
  165,
  20,
  -135,
  -5,
  -90,
  140,
]
const shards = computed(() => {
  if (!props.bursting && !hit.value)
    return []
  const n = props.bursting
    ? SHARD_ANGLES.length
    : Math.min(6, 2 + props.taps)
  const reach = props.bursting
    ? 72
    : 26 + 8 * force.value
  return SHARD_ANGLES.slice(0, n).map((angle, i) => {
    const rad = angle * Math.PI / 180
    const x = 50 + Math.cos(rad) * 34
    const y = 58 + Math.sin(rad) * 42
    return {
      points: `${x - 6},${y + 3} ${x + 1},${y - 6} ${x + 6},${y + 4}`,
      style: {
        '--dx': `${Math.cos(rad) * reach}px`,
        '--dy': `${Math.sin(rad) * reach}px`,
        '--spin': `${i % 2
          ? 200
          : -160}deg`,
      },
    }
  })
})
const fill = computed(() => props.idle
  ? 0.18
  : 0.2 + Math.min(1, props.progress) * 0.3)
const haloAlpha = ['00', '22', '44', '77', '99'] as const

const SPOTS: ReadonlyArray<readonly [number, number, number]> = [
  [34, 48, 5],
  [62, 40, 4],
  [56, 72, 6],
  [30, 76, 4],
  [70, 64, 3.5],
]
</script>

<template>
  <span
    :key="shake"
    class="egg-art"
    :class="{
      'egg-art--wobble': stage >= 3 && !taps && !bursting,
      'egg-art--tap': hit,
      'egg-art--burst': bursting,
    }"
    :style="{ '--force': force }"
    aria-hidden="true"
  >
    <span
      v-if="stage > 0"
      class="egg-art__halo"
      :style="{ background: `radial-gradient(circle, ${color}${haloAlpha[stage]} 0%, transparent 68%)` }"
    />
    <span v-if="hit || bursting" class="egg-art__ring" :style="{ borderColor: color }" />
    <svg viewBox="0 0 100 108" class="egg-art__shell relative block h-full w-full overflow-visible">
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
        :class="{ 'egg-art__crack--new': (hit || bursting) && i > oldCracks }"
        pathLength="1"
        fill="none"
        stroke="currentColor"
        stroke-width="2.4"
        stroke-linecap="round"
        stroke-linejoin="round"
        opacity=".8"
      />
    </svg>
    <svg v-if="shards.length" viewBox="0 0 100 108" class="egg-art__shards">
      <polygon
        v-for="(shard, i) in shards"
        :key="i"
        :points="shard.points"
        :style="shard.style"
        :fill="color"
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
.egg-art--tap .egg-art__shell {
  transform-origin: 50% 90%;
  animation: egg-tap 0.45s ease-out;
}
.egg-art--burst .egg-art__shell {
  transform-origin: 50% 60%;
  animation: egg-burst 0.45s ease-in forwards;
}
.egg-art--burst .egg-art__halo {
  animation: egg-flash 0.45s ease-out forwards;
}
.egg-art__crack--new {
  stroke-dasharray: 1 1;
  animation: egg-crack 0.25s ease-out;
}
.egg-art__ring {
  position: absolute;
  inset: 0;
  border: 3px solid;
  border-radius: 9999px;
  pointer-events: none;
  opacity: 0;
  animation: egg-ring 0.45s ease-out;
}
.egg-art__shards {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}
.egg-art__shards polygon {
  transform-box: fill-box;
  transform-origin: center;
  opacity: 0;
  animation: egg-shard 0.45s ease-out;
}
@keyframes egg-tap {
  0% {
    transform: none;
  }
  15% {
    transform: scale(calc(1 + 0.08 * var(--force)), calc(1 - 0.08 * var(--force)));
  }
  35% {
    transform: translateY(calc(-7% * var(--force))) rotate(calc(-8deg * var(--force))) scale(0.96, 1.05);
  }
  55% {
    transform: translateY(-2%) rotate(calc(7deg * var(--force)));
  }
  75% {
    transform: rotate(calc(-4deg * var(--force)));
  }
  100% {
    transform: none;
  }
}
@keyframes egg-burst {
  0% {
    transform: scale(1);
    opacity: 1;
  }
  25% {
    transform: scale(1.2, 0.82);
    opacity: 1;
  }
  55% {
    transform: scale(1.18) rotate(-5deg);
    opacity: 1;
  }
  100% {
    transform: scale(1.45);
    opacity: 0;
  }
}
@keyframes egg-flash {
  0% {
    opacity: 0.6;
    transform: scale(1);
  }
  40% {
    opacity: 1;
    transform: scale(1.5);
  }
  100% {
    opacity: 0;
    transform: scale(2);
  }
}
@keyframes egg-crack {
  from {
    stroke-dashoffset: 1;
  }
  to {
    stroke-dashoffset: 0;
  }
}
@keyframes egg-ring {
  0% {
    opacity: 0.8;
    transform: scale(0.7);
  }
  100% {
    opacity: 0;
    transform: scale(1.45);
  }
}
@keyframes egg-shard {
  0% {
    opacity: 1;
    transform: none;
  }
  60% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translate(var(--dx), var(--dy)) rotate(var(--spin));
  }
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
html.reduce-motion .egg-art__halo,
html.reduce-motion .egg-art--wobble,
html.reduce-motion .egg-art--tap .egg-art__shell,
html.reduce-motion .egg-art--burst .egg-art__shell,
html.reduce-motion .egg-art--burst .egg-art__halo,
html.reduce-motion .egg-art__crack--new {
  animation: none;
}
html.reduce-motion .egg-art__ring,
html.reduce-motion .egg-art__shards {
  display: none;
}
</style>
