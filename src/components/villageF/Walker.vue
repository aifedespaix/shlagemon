<script setup lang="ts">
import type { Point, WalkSpot } from '~/utils/villageF/walk'
import { ISLES, walkRoute } from '~/utils/villageF/walk'

/**
 * Le Shlagémon du joueur sur l'île : il suit les sentiers vers le lieu visé, par
 * petits bonds comme en infiltration (penché, étiré, retourné par la tranche).
 */
const props = defineProps<{ start: WalkSpot }>()
const mon = computed(() => useShlagedexStore().activeShlagemon)

const root = ref<HTMLElement>()
const body = ref<HTMLElement>()
const shade = ref<HTMLElement>()
const parent = computed(() => root.value?.parentElement)
const { width, height } = useElementSize(parent)
const layout = computed(() => width.value && width.value >= height.value
  ? 'wide'
  : 'tall')

/** Le lieu vers lequel il va (ou où il se tient). */
const goal = ref<WalkSpot>(props.start)
const at = ref<Point>(ISLES.tall.stands[props.start])

/** Durée d'un bond, comme un pas en infiltration. */
const HOP = 150
let raf = 0
let face = -1
let flip = 1
let arrive: (() => void) | undefined
/** Le trajet en cours, en pourcentages, et le chemin déjà fait. */
let route: Point[] = []
let done = 0

function still() {
  return typeof matchMedia !== 'function'
    || matchMedia('(prefers-reduced-motion: reduce)').matches
    || document.documentElement.classList.contains('reduce-motion')
}

const px = (a: Point, b: Point) => Math.hypot((b.x - a.x) * width.value / 100, (b.y - a.y) * height.value / 100)

function pose(hop: number, gait: number) {
  if (!body.value || !shade.value)
    return
  const jump = Math.sin(hop * Math.PI)
  // le dessin regarde à gauche : miroir quand il part à droite, en passant par la tranche
  const turned = Math.abs(flip) < 0.08
    ? 0.08
    : flip
  body.value.style.transform = `translateY(${-jump * 22}%) rotate(${gait * 9}deg) scale(${turned * (1 - jump * 0.08)}, ${1 + jump * 0.08})`
  shade.value.style.scale = `${1 - jump * 0.3}`
}

function stop() {
  cancelAnimationFrame(raf)
  raf = 0
  arrive?.()
  arrive = undefined
}

function land() {
  route = []
  at.value = ISLES[layout.value].stands[goal.value]
  flip = face > 0
    ? -1
    : 1
  pose(0, 0)
  stop()
}

/**
 * Aller à un lieu. Depuis le milieu d'un trajet, il repart d'où il est.
 * `max` borne la durée : un toucher ne doit pas faire attendre.
 */
function go(to: WalkSpot, max = 1100): Promise<void> {
  const from = goal.value
  if (to === from && !raf)
    return Promise.resolve()
  let way = walkRoute(layout.value, from, to)
  if (raf && route.length) {
    // au milieu d'un trajet : finir le segment en cours ou revenir en arrière, au plus court
    let walked = 0
    let i = 1
    while (i < route.length - 1 && walked + px(route[i - 1], route[i]) < done) walked += px(route[i - 1], route[i++])
    if (to === from) {
      way = route
    }
    else {
      way = [
        at.value,
        ...route.slice(0, i).toReversed(),
        ...way.slice(1),
      ]
    }
    const ahead = [
      at.value,
      ...route.slice(i),
      ...walkRoute(layout.value, from, to).slice(1),
    ]
    const total = (points: Point[]) => points.reduce((sum, q, n) => n
      ? sum + px(points[n - 1], q)
      : 0, 0)
    if (to !== from && total(ahead) < total(way))
      way = ahead
  }
  goal.value = to
  stop()
  const length = way.reduce((sum, q, n) => n
    ? sum + px(way[n - 1], q)
    : 0, 0)
  if (!length || !width.value || still()) {
    land()
    return Promise.resolve()
  }
  route = way
  done = 0
  const hero = root.value?.offsetWidth || 60
  const time = Math.min(max, length / (hero * 0.6) * HOP)
  const hops = Math.max(1, Math.round(time / HOP))
  let begin = 0
  let last = 0
  raf = requestAnimationFrame(function frame(now) {
    begin ||= now
    const t = Math.min(1, (now - begin) / time)
    done = length * t
    let left = done
    let i = 1
    while (i < way.length - 1 && left > px(way[i - 1], way[i])) left -= px(way[i - 1], way[i++])
    const a = way[i - 1]
    const b = way[i]
    const k = Math.min(1, left / (px(a, b) || 1))
    at.value = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }
    if (Math.abs(b.x - a.x) > 0.2) {
      face = b.x > a.x
        ? 1
        : -1
    }
    const want = face > 0
      ? -1
      : 1
    const dt = last
      ? (now - last) / 1000
      : 0
    last = now
    flip += Math.sign(want - flip) * Math.min(Math.abs(want - flip), dt * 11)
    const hop = (t * hops) % 1
    pose(hop, Math.sin(t * hops * Math.PI))
    if (t >= 1)
      return land()
    raf = requestAnimationFrame(frame)
  })
  return new Promise(resolve => (arrive = resolve))
}

watch(layout, () => land())
onBeforeUnmount(stop)

/** Le lieu le plus proche d'un point de la carte, en pourcentages. */
function nearest(point: Point): WalkSpot {
  const stands = ISLES[layout.value].stands
  return (Object.keys(stands) as WalkSpot[]).reduce((a, b) => px(point, stands[b]) < px(point, stands[a])
    ? b
    : a)
}

defineExpose({ go, nearest })
</script>

<template>
  <div ref="root" class="walker" aria-hidden="true" data-test="vf-walker" :data-at="goal" :style="{ left: `${at.x}%`, top: `${at.y}%` }">
    <div ref="shade" class="walker__shade" />
    <div ref="body" class="walker__body">
      <ShlagemonImage v-if="mon" :id="mon.base.id" alt="" :shiny="mon.isShiny" :ultra="!!mon.isUltra" class="h-full w-full" />
    </div>
  </div>
</template>

<style scoped>
.walker {
  position: absolute;
  z-index: 1;
  width: var(--walker, 3rem);
  aspect-ratio: 1;
  translate: -50% -75%;
  pointer-events: none;
}
.walker__body {
  width: 100%;
  height: 100%;
  transform-origin: 50% 100%;
}
.walker__shade {
  position: absolute;
  bottom: -4%;
  left: 15%;
  width: 70%;
  height: 16%;
  border-radius: 50%;
  background: rgb(0 0 0 / 0.28);
}
</style>
