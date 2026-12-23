<script setup lang="ts">
import { zonesData } from '~/data/zones'

/**
 * La maladie tombe sur le labo, puis traverse la carte : la caméra la suit de
 * lieu en lieu, un point par lieu touché, avant de reculer sur la région
 * entière qui s'allume.
 */
/** Étapes du trajet, du labo jusqu'à la toute première plaine. */
const ROUTE = [
  'laboratory',
  'mont-kouillasse',
  'trou-du-bide',
  'vallee-des-chieurs',
  'ravin-fesse-molle',
  'plaine-kekette',
]
/** Le monde fait 192 × 256 unités au niveau de zoom 0. */
const WORLD = { width: 192, height: 256 }
const LEG_BEATS = 2.6
const FIRST_LEG = 4
const REVEAL = FIRST_LEG + LEG_BEATS * (ROUTE.length - 1) + 1.6

const { t } = useI18n()
const { score, landscape, reduced, burst, impact, pulse, next, at, tick } = useAnomalyScene()

interface Place { id: string, name: string, x: number, y: number }
const places: Place[] = zonesData.map(zone => ({
  id: zone.id,
  name: zone.name,
  x: zone.position.lng / WORLD.width * 100,
  y: -zone.position.lat / WORLD.height * 100,
}))
const route = ROUTE.map(id => places.find(p => p.id === id)).filter((p): p is Place => !!p)
/** Le reste de la région, du sud vers le nord. */
const rest = places.filter(p => !ROUTE.includes(p.id)).sort((a, b) => b.y - a.y)
const order = [
  ...route,
  ...rest,
]

/** Tuiles : le niveau fin sur grand écran, le niveau du dessous sur téléphone. */
const level = landscape.value
  ? { z: 4, columns: 12, rows: 16 }
  : { z: 3, columns: 6, rows: 8 }
const tiles = Array.from({ length: level.columns * level.rows }, (_, i) =>
  `/map/main/tiles/${level.z}/${i % level.columns}/${Math.floor(i / level.columns)}.webp`)

const hit = ref(0)
const wide = ref(false)
const target = ref(0)
/** Tronçons tracés entre les étapes, en courbe. */
const legs = computed(() => route.slice(1, target.value + 1).map((to, i) => {
  const from = route[i]
  const bend = i % 2
    ? 16
    : -16
  const [x1, y1, x2, y2] = [from.x, from.y, to.x, to.y].map((v, k) => v * (k % 2
    ? WORLD.height
    : WORLD.width) / 100)
  return `M${x1} ${y1} Q${(x1 + x2) / 2 + bend} ${(y1 + y2) / 2} ${x2} ${y2}`
}))
const caption = ref<{ key: string, alert?: boolean } | null>(null)

/** Échelle du survol, assez près pour lire le relief. */
const CLOSE = 2.5
/** Bornes de la caméra : l'écran ne sort jamais de la carte. */
const view = (() => {
  const { innerWidth: w, innerHeight: h } = window
  const mapWidth = Math.max(w, 0.75 * h) * CLOSE
  // Demi-écran en % de la carte agrandie, plus le bord estompé des tuiles.
  return {
    x: 50 * w / mapWidth + 3,
    top: 44 * h / (mapWidth * 4 / 3) + 3,
    bottom: 56 * h / (mapWidth * 4 / 3) + 3,
  }
})()
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
/** Échelle qui montre la carte entière sur 96 % de la hauteur. */
const fit = Math.min(1, 0.72 * window.innerHeight / Math.max(window.innerWidth, 0.75 * window.innerHeight))
const camera = computed(() => {
  const scale = wide.value
    ? fit
    : CLOSE
  const { x, y } = wide.value
    ? { x: 50, y: 50 }
    : {
        x: clamp(route[target.value].x, view.x, 100 - view.x),
        y: clamp(route[target.value].y, view.top, 100 - view.bottom),
      }
  return {
    '--s': scale,
    'transform': `scale(var(--s)) translate(${-x}%, ${-y}%)`,
  }
})

function say(key: string, alert = false) {
  caption.value = { key, alert }
  tick(t(`components.anomaly.Reveal.map.${key}`), alert
    ? 50
    : 57)
}
function strike(n: number) {
  hit.value = n
  impact()
  // Le « ping » d'un sonar, un ton plus haut à chaque lieu.
  score.tone(74 + n * 2, 1.1, { type: 'sine', vol: 0.2, wet: 0.9 })
  score.tone(86 + n * 2, 0.5, { type: 'sine', vol: 0.1, wet: 0.9 }, 0.14)
}

onMounted(() => {
  // La première tombe sur le labo.
  score.tone(98, 0.62, { type: 'sine', vol: 0.12, to: 40 })
  at(1, () => {
    burst()
    strike(1)
    score.music(7, 2)
  })
  at(2, () => say('lock'))
  route.slice(1).forEach((_, i) => {
    const start = FIRST_LEG + i * LEG_BEATS
    at(start, () => {
      target.value = i + 1
      score.noise(0.9, 0.1, 900, 'bandpass')
      score.tone(45 + i * 2, 0.8, { type: 'triangle', vol: 0.09, to: 57 + i * 2 })
    })
    at(start + 1.5, () => strike(i + 2))
  })
  at(FIRST_LEG + LEG_BEATS * 2 + 1.7, () => say('notGift'))
  at(REVEAL, () => {
    wide.value = true
    score.riser(5)
    say('disease', true)
  })
  rest.forEach((_, i) => at(REVEAL + 1.3 + i * 3.8 / rest.length, () => {
    hit.value = route.length + i + 1
    score.tone(60 + i, 0.16, { type: 'sine', vol: 0.13, wet: 0.6 })
    if (i % 4 === 0)
      pulse()
  }))
  at(REVEAL + 5.4, () => {
    burst('#b83dff')
    impact()
    say('everywhere', true)
  })
  at(REVEAL + 8.5, next)
})
</script>

<template>
  <div class="anomaly-scene travel" :class="{ wide }">
    <div class="map" :style="camera" aria-hidden="true">
      <div class="tiles" :style="{ gridTemplateColumns: `repeat(${level.columns}, 1fr)` }">
        <img v-for="src in tiles" :key="src" :src="src" alt="">
      </div>
      <i
        v-for="place in order.slice(0, hit)"
        :key="place.id"
        class="stain"
        :style="{ left: `${place.x}%`, top: `${place.y}%` }"
      />
      <svg class="path" :viewBox="`0 0 ${WORLD.width} ${WORLD.height}`">
        <path v-for="d in legs" :key="d" class="under" :d="d" pathLength="1" />
        <path v-for="d in legs" :key="`${d}·`" :d="d" pathLength="1" />
      </svg>
      <template v-for="(place, i) in order" :key="place.id">
        <span
          v-if="i < hit || (i === hit && i <= target)"
          class="pin"
          :class="{ hit: i < hit }"
          :style="{ left: `${place.x}%`, top: `${place.y}%` }"
        >
          <i v-if="i < route.length && !reduced" class="meteor" :class="{ first: i === 0 }" />
          <template v-if="i < hit">
            <i class="dot" />
            <template v-if="!wide">
              <i class="ring" /><i class="late ring" />
              <span class="tag" :class="{ left: place.x > 80 }"><small>{{ t('components.anomaly.Reveal.map.hit') }}</small>{{ t(place.name) }}</span>
            </template>
          </template>
        </span>
      </template>
    </div>

    <p class="anomaly-heavy counter">
      {{ t('components.anomaly.Reveal.map.count', { n: hit, total: places.length }) }}
    </p>
    <p v-if="caption" class="anomaly-heavy caption" :class="{ alert: caption.alert }" aria-live="polite">
      <AnomalyWords :text="t(`components.anomaly.Reveal.map.${caption.key}`)" />
    </p>
  </div>
</template>

<style scoped>
.travel {
  padding: 0;
}
.map {
  /* Largeur qui couvre l'écran. */
  --w: max(100cqw, 75cqh);
  position: absolute;
  left: 50%;
  top: 44%;
  width: var(--w);
  aspect-ratio: 3 / 4;
  transform-origin: 0 0;
  transition:
    transform 0.94s cubic-bezier(0.6, 0, 0.25, 1),
    left 1.6s cubic-bezier(0.6, 0, 0.25, 1);
}
.wide .map {
  top: 50%;
  transition-duration: 1.6s;
}
.tiles {
  position: absolute;
  inset: 0;
  display: grid;
}
.tiles img {
  display: block;
  width: 100%;
  aspect-ratio: 1;
}
.wide .tiles {
  filter: saturate(0.6) brightness(0.8);
  transition: filter 3s;
}
.stain {
  position: absolute;
  width: 26%;
  aspect-ratio: 1;
  translate: -50% -50%;
  border-radius: 50%;
  background: radial-gradient(circle, #b83dffb0 0 30%, #b83dff55 55%, transparent 70%);
  animation: stain 2.4s cubic-bezier(0.1, 0.8, 0.3, 1) both;
}
.path {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
}
.path path {
  fill: none;
  stroke: #fff;
  stroke-width: calc(1px / var(--s));
  stroke-linecap: round;
  stroke-dasharray: 1;
  animation: draw 0.94s ease-in-out both;
}
.path .under {
  stroke: var(--violet);
  stroke-width: calc(3px / var(--s));
}
.wide .path path {
  opacity: 0.55;
}
.pin {
  position: absolute;
  width: 0;
  height: 0;
  transform: scale(calc(1 / var(--s)));
  transition: transform 1.6s;
}
.dot {
  position: absolute;
  width: 5cqmin;
  height: 5cqmin;
  margin: -2.5cqmin;
  border: 0.8cqmin solid #fff;
  border-radius: 50%;
  background: var(--violet);
  box-shadow: 0 0 0 0.6cqmin #000;
  animation: anomaly-pop 0.35s cubic-bezier(0.2, 2, 0.4, 1) both;
}
.wide .dot {
  width: 2.4cqmin;
  height: 2.4cqmin;
  margin: -1.2cqmin;
  border-width: 0.4cqmin;
  box-shadow: 0 0 0 0.3cqmin #000;
}
.ring {
  position: absolute;
  width: 6cqmin;
  height: 6cqmin;
  margin: -3cqmin;
  border: 0.8cqmin solid var(--violet);
  border-radius: 50%;
  opacity: 0;
  animation: ring 1.25s ease-out infinite;
}
.ring.late {
  border-color: #fff;
  animation-delay: 0.4s;
}
.tag {
  position: absolute;
  bottom: 5cqmin;
  translate: -50% 0;
  padding: 1.2cqmin 2.4cqmin;
  border: 3px solid #000;
  border-radius: 10px;
  background: #fff;
  color: #141218;
  font-family: var(--poster);
  font-size: max(18px, 5cqmin);
  line-height: 1;
  white-space: nowrap;
  animation: anomaly-slam 0.32s 0.1s cubic-bezier(0.2, 1.6, 0.4, 1) both;
}
.tag.left {
  translate: -82% 0;
}
.tag small {
  display: block;
  margin-bottom: 0.5cqmin;
  font: 700 max(11px, 2cqmin) var(--mono);
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #8a14c9;
}
.meteor {
  position: absolute;
  left: -0.9cqmin;
  bottom: 0;
  width: 1.8cqmin;
  height: 34cqmin;
  border-radius: 9px;
  background: linear-gradient(transparent, var(--violet) 60%, #fff);
  transform-origin: bottom;
  rotate: 28deg;
  opacity: 0;
  animation: fall 0.36s 0.58s ease-in;
}
.meteor.first {
  height: 60cqmin;
  animation: fall 0.6s ease-in;
}
.counter {
  position: absolute;
  top: max(3cqmin, env(safe-area-inset-top));
  padding: 1cqmin 2.4cqmin;
  border-radius: 10px;
  background: #0b0a10d9;
  font-size: max(17px, 4cqmin);
  color: #e3b3ff;
  font-variant-numeric: tabular-nums;
}
.caption {
  position: absolute;
  bottom: max(16cqmin, 84px);
  width: min(92cqw, 130cqmin);
  padding: 3cqmin 4cqmin;
  border: 3px solid var(--ink);
  border-radius: 14px;
  background: #17141f;
  box-shadow: 1.4cqmin 1.4cqmin 0 #000;
  font-size: max(24px, 7cqmin);
}
.caption.alert {
  border-color: #000;
  background: var(--violet);
  color: #fff;
}
/* Paysage : la carte entière à gauche, le texte à droite, rien ne se cache. */
@container (orientation: landscape) {
  .wide .map {
    left: 27%;
  }
  .wide .caption {
    top: 50%;
    bottom: auto;
    left: 52cqw;
    width: 43cqw;
    translate: 0 -50%;
    font-size: 10cqmin;
  }
  .wide .counter {
    top: 12cqh;
    left: 52cqw;
    width: 43cqw;
    font-size: 6cqmin;
  }
}
@keyframes stain {
  from {
    transform: scale(0);
  }
}
@keyframes draw {
  from {
    stroke-dashoffset: 1;
  }
  to {
    stroke-dashoffset: 0;
  }
}
@keyframes ring {
  from {
    transform: scale(0.6);
    opacity: 1;
  }
  to {
    transform: scale(5);
    opacity: 0;
  }
}
@keyframes fall {
  from {
    transform: translateY(-80cqh);
    opacity: 1;
  }
  to {
    transform: none;
    opacity: 1;
  }
}
</style>
