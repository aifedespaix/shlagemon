<script setup lang="ts">
import { playTitle } from '~/utils/introScore'
import '../anomaly/stage.css'
import '../finale/finale.css'

/**
 * La première arrivée sur l'île : six tableaux que le joueur fait avancer
 * lui-même, et qu'il peut passer d'un bouton. Habillage, voix et notes sont
 * ceux des cinématiques de l'anomalie.
 */
const emit = defineEmits<{ (e: 'done'): void }>()

const k = 'components.villageF.Landing'
const { t } = useI18n()
const score = useAnomalyScore({ precompute: false })
const reduced = useReducedMotion()
const dex = useShlagedexStore()
const mounted = useMounted()
/** Chaque décor est dessiné deux fois : debout et couché. */
const landscape = useMediaQuery('(min-aspect-ratio: 1/1)')

const SCENES = [
  'sea',
  'shore',
  'guard',
  'mon',
  'villages',
  'title',
] as const
const step = ref(0)
const scene = computed(() => SCENES[step.value])
const shaking = ref(false)

let shakeTimer: ReturnType<typeof setTimeout> | undefined
function shake() {
  shaking.value = false
  clearTimeout(shakeTimer)
  void nextTick(() => {
    shaking.value = true
    shakeTimer = setTimeout(() => (shaking.value = false), 500)
  })
}

/** Le dernier tableau se referme en iris, et l'île apparaît derrière. */
const closing = ref(false)
let closeTimer: ReturnType<typeof setTimeout> | undefined
function finish() {
  if (closing.value)
    return
  closing.value = true
  score.stop(0.6)
  if (reduced.value)
    emit('done')
  else
    closeTimer = setTimeout(emit, 420, 'done')
}
function next() {
  if (step.value === SCENES.length - 1)
    return finish()
  score.cut()
  step.value++
  if (scene.value === 'title')
    playTitle(score)
}

// Les outils de scène des grandes cinématiques, réduits à ce qui sert ici.
function none() {}
const mon = computed(() => dex.activeShlagemon)
provideAnomalyStage({
  paused: computed(() => false),
  score,
  reduced,
  landscape,
  replay: false,
  crew: computed(() => mon.value
    ? [
        { id: mon.value.base.id, shiny: mon.value.isShiny, ultra: !!mon.value.isUltra },
      ]
    : []),
  heroName: computed(() => mon.value
    ? t(mon.value.base.name)
    : ''),
  averageLevel: computed(() => 0),
  burst: none,
  shake,
  pulse: none,
  impact: shake,
  next,
  finish,
  canFight: computed(() => false),
})

useBackLayer(finish)
useEventListener('keydown', (e: KeyboardEvent) => {
  if (e.key !== 'Escape')
    return
  e.preventDefault()
  e.stopImmediatePropagation()
  finish()
}, { capture: true })

const button = ref<HTMLButtonElement>()
onMounted(() => {
  score.start()
  score.mix(-3, 0)
  // Images chargées d'avance : une image en retard rate son temps.
  for (const id of ['ondejeune', 'caillou', 'sachatte'])
    new Image().src = `/characters/${id}/${id}-w512.webp`
  void nextTick(() => button.value?.focus({ preventScroll: true }))
})
onBeforeUnmount(() => {
  clearTimeout(shakeTimer)
  clearTimeout(closeTimer)
  score.stop(0.3)
})
</script>

<template>
  <Teleport v-if="mounted" to="body">
    <div
      class="anomaly-stage finale landing"
      :class="{ shaking }"
      role="dialog"
      aria-modal="true"
      :aria-label="t(`${k}.aria`)"
      :data-scene="scene"
      data-test="vf-landing"
      @pointerdown="score.wake"
    >
      <VillageFLandingScene :key="scene" :scene="scene">
        <button ref="button" type="button" class="anomaly-cta" data-test="vf-landing-next" @click="next">
          {{ t(`${k}.${scene === 'title' ? 'enter' : 'next'}`) }}
        </button>
      </VillageFLandingScene>
      <!-- D'un tableau à l'autre, un volet balaie l'écran. -->
      <i :key="`wipe-${step}`" class="wipe" data-motion-only aria-hidden="true" />
      <i v-if="closing" class="iris" data-motion-only aria-hidden="true" />
      <button type="button" class="corner" :aria-label="t(`${k}.skip`)" data-test="vf-landing-skip" @click="finish">
        <span class="i-carbon-skip-forward-filled" aria-hidden="true" />
      </button>
    </div>
  </Teleport>
</template>

<style scoped>
.wipe {
  position: absolute;
  inset: 0 -12%;
  z-index: 200;
  border-left: 14px solid var(--yellow);
  background: #15131c;
  pointer-events: none;
  animation: wipe 0.34s cubic-bezier(0.5, 0, 0.75, 0.5) both;
}
.iris {
  position: absolute;
  top: 46%;
  left: 50%;
  z-index: 400;
  width: 130vmax;
  height: 130vmax;
  border-radius: 50%;
  box-shadow: 0 0 0 150vmax #15131c;
  transform: translate(-50%, -50%);
  animation: iris 0.4s cubic-bezier(0.5, 0, 0.8, 0.5) forwards;
}
@keyframes wipe {
  from {
    transform: translateX(0) skewX(-6deg);
  }
  to {
    transform: translateX(125%) skewX(-6deg);
  }
}
@keyframes iris {
  to {
    width: 0;
    height: 0;
  }
}
.corner {
  position: absolute;
  top: calc(10px + env(safe-area-inset-top));
  right: 10px;
  z-index: 300;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 2px solid var(--ink);
  border-radius: 50%;
  background: #000;
  color: var(--ink);
  font-size: 20px;
  cursor: pointer;
}
.corner:focus-visible {
  outline: 3px solid var(--yellow);
  outline-offset: 2px;
}
/* Thème sombre : la réplique quitte son papier blanc. */
:global(html.dark .landing .bubble) {
  border-color: #e9e2d0;
  background: #1c1a26;
  color: #f4efe2;
}
</style>
