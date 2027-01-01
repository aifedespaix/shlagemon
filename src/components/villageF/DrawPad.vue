<script setup lang="ts">
/** Le carton à découper : on dessine la forme de son propre pochoir. */
const emit = defineEmits<{ cut: [shape: { d: string, line?: number }] }>()

const k = 'components.villageF.Tags'
const { t } = useI18n()
const audio = useAudioStore()

type Point = [number, number]
/** Assez pour un dessin, assez peu pour la sauvegarde. */
const MAX_POINTS = 400
const strokes = ref<Point[][]>([])
const solid = ref(false)
const pad = ref<SVGSVGElement>()
let drawing = false

const count = computed(() => strokes.value.reduce((n, s) => n + s.length, 0))

function path(stroke: Point[]) {
  const [first, ...rest] = stroke
  // Un simple point garde une longueur : le bout rond le dessine.
  const tail = rest.length
    ? rest.map(([x, y]) => `L${x} ${y}`).join('')
    : `L${first[0] + 1} ${first[1]}`
  return `M${first[0]} ${first[1]}${tail}`
}
const d = computed(() => strokes.value.map(s => path(s) + (solid.value ? 'Z' : '')).join(''))

function at(event: PointerEvent): Point {
  const box = pad.value!.getBoundingClientRect()
  const clamp = (v: number) => Math.round(Math.max(4, Math.min(96, v * 100)))
  return [
    clamp((event.clientX - box.left) / box.width),
    clamp((event.clientY - box.top) / box.height),
  ]
}
function down(event: PointerEvent) {
  if (count.value >= MAX_POINTS)
    return
  pad.value!.setPointerCapture(event.pointerId)
  drawing = true
  strokes.value.push([
    at(event),
  ])
}
function move(event: PointerEvent) {
  if (!drawing || count.value >= MAX_POINTS)
    return
  const stroke = strokes.value.at(-1)!
  const point = at(event)
  const last = stroke.at(-1)!
  if (Math.hypot(point[0] - last[0], point[1] - last[1]) >= 2.5)
    stroke.push(point)
}
const up = () => (drawing = false)

function undo() {
  strokes.value.pop()
  audio.playSynthSfx('vfTap')
}
function clear() {
  strokes.value = []
  audio.playSynthSfx('vfTap')
}
function done() {
  if (strokes.value.length) {
    emit('cut', {
      d: d.value,
      line: solid.value ? undefined : 9,
    })
  }
}
</script>

<template>
  <div class="draw">
    <div class="draw__pad">
      <svg
        ref="pad"
        viewBox="0 0 100 100"
        role="img"
        :aria-label="t(`${k}.pad`)"
        data-test="vf-tags-pad"
        @pointerdown="down"
        @pointermove="move"
        @pointerup="up"
        @pointercancel="up"
      >
        <path :d="d" :class="{ solid }" />
      </svg>
      <p v-if="!strokes.length" aria-hidden="true">
        {{ t(`${k}.padHint`) }}
      </p>
    </div>
    <div class="flex items-center gap-2">
      <div class="draw__mode">
        <button type="button" :aria-pressed="!solid" @click="solid = false">
          {{ t(`${k}.stroke`) }}
        </button>
        <button type="button" :aria-pressed="solid" @click="solid = true">
          {{ t(`${k}.solid`) }}
        </button>
      </div>
      <span class="flex-1" />
      <UiButton variant="outline" tone="neutral" native-type="button" :disabled="!strokes.length" :aria-label="t(`${k}.undo`)" @click="undo">
        <span class="i-carbon:undo" aria-hidden="true" />
      </UiButton>
      <UiButton variant="outline" tone="neutral" native-type="button" :disabled="!strokes.length" :aria-label="t(`${k}.clear`)" @click="clear">
        <span class="i-carbon:trash-can" aria-hidden="true" />
      </UiButton>
    </div>
    <UiButton native-type="button" size="lg" :disabled="!strokes.length" data-test="vf-tags-draw-cut" @click="done">
      {{ t(`${k}.use`) }}
    </UiButton>
  </div>
</template>

<style scoped>
.draw {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.draw__pad {
  position: relative;
  width: min(100%, 52vh);
  margin: 0 auto;
  aspect-ratio: 1;
}
/* Du carton, dans les deux thèmes. */
.draw__pad svg {
  width: 100%;
  height: 100%;
  border-radius: 0.75rem;
  background: #c9a36c;
  cursor: crosshair;
  touch-action: none;
}
.draw__pad path {
  fill: none;
  stroke: #1b1206;
  stroke-width: 9;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.draw__pad path.solid {
  fill: #1b1206;
  fill-rule: evenodd;
  stroke-width: 1.5;
}
.draw__pad p {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  margin: 0;
  padding: 1rem;
  color: #3a2810;
  font-weight: 700;
  text-align: center;
  pointer-events: none;
}
.draw__mode {
  display: flex;
  overflow: hidden;
  border: 2px solid rgb(128 128 150 / 0.35);
  border-radius: 0.75rem;
}
.draw__mode button {
  min-height: 2.5rem;
  padding: 0 0.875rem;
  border: 0;
  background: none;
  color: inherit;
  font-weight: 700;
  cursor: pointer;
}
.draw__mode button[aria-pressed='true'] {
  background: rgb(139 92 246 / 0.25);
}
</style>
