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

let finished = false
function finish() {
  if (finished)
    return
  finished = true
  score.stop(0.6)
  emit('done')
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
  landscape: computed(() => false),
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
      <button type="button" class="corner" :aria-label="t(`${k}.skip`)" data-test="vf-landing-skip" @click="finish">
        <span class="i-carbon-skip-forward-filled" aria-hidden="true" />
      </button>
    </div>
  </Teleport>
</template>

<style scoped>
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
</style>
