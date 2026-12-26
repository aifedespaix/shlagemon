<script setup lang="ts">
import type { CrewMember } from '~/composables/useAnomalyStage'
import { allShlagemons } from '~/data/shlagemons'
import SceneBreakout from './scene/Breakout.vue'
import SceneEscape from './scene/Escape.vue'
import SceneFall from './scene/Fall.vue'
import SceneNobody from './scene/Nobody.vue'
import SceneParty from './scene/Party.vue'
import SceneStrike from './scene/Strike.vue'
import SceneTapes from './scene/Tapes.vue'
import SceneVats from './scene/Vats.vue'
import '../anomaly/stage.css'
import './finale.css'

/**
 * Cinématique finale, après la victoire sur le boss : le dernier coup, les
 * cuves, les enregistrements de Merdant, la spore qui cherche un hôte, les
 * fascistes sans public, la fête et le générique, la maladie qui sort de
 * l'écran, puis l'appel au joueur.
 *
 * Même mécanique que la cinématique de l'anomalie (`useAnomalyScene`, son
 * synthétisé et obligatoire, question avant de passer). Avec `replay`, elle se
 * ferme à tout moment et saute de scène en scène.
 */
const props = defineProps<{ replay?: boolean }>()
const emit = defineEmits<{ (e: 'done'): void }>()

const { t } = useI18n()
const anomaly = useAnomalyStore()
const audio = useAudioStore()
const dex = useShlagedexStore()
const panel = useMainPanelStore()
const reduced = useReducedMotion()
const score = useAnomalyScore()
const landscape = useMediaQuery('(orientation: landscape)')

/** `mix` : niveaux de la musique et des bruitages, en dB. */
const SCENES = [
  {
    id: 'strike',
    component: SceneStrike,
    mix: [-6, 1],
  },
  {
    id: 'vats',
    component: SceneVats,
    mix: [-7, 0],
  },
  {
    id: 'tapes',
    component: SceneTapes,
    mix: [-9, 0],
  },
  {
    id: 'escape',
    component: SceneEscape,
    mix: [-10, 1],
  },
  {
    id: 'nobody',
    component: SceneNobody,
    mix: [-9, 0],
  },
  {
    id: 'party',
    component: SceneParty,
    mix: [-4.5, 0],
  },
  {
    id: 'breakout',
    component: SceneBreakout,
    mix: [-6, 0],
  },
  {
    id: 'fall',
    component: SceneFall,
    mix: [-6, 1],
  },
] as const
const CREW_SIZE = 24

const index = ref(0)
const scene = computed(() => SCENES[index.value])
const shaking = ref(false)
const flash = ref<{ id: number, color: string } | null>(null)
const pulses = ref(0)
let shakeTimer: ReturnType<typeof setTimeout> | undefined
let uid = 0

/** Le principal d'abord, puis les plus forts : figé à l'ouverture. */
const crew: CrewMember[] = (() => {
  const seen = new Set<string>()
  const active = dex.activeShlagemon
  const owned = [...dex.shlagemons].sort((a, b) => b.lvl - a.lvl)
  const members: CrewMember[] = []
  for (const mon of active
    ? [active, ...owned]
    : owned) {
    if (seen.has(mon.base.id))
      continue
    seen.add(mon.base.id)
    members.push({ id: mon.base.id, shiny: mon.isShiny, ultra: !!mon.isUltra })
    if (members.length === CREW_SIZE)
      break
  }
  for (const base of allShlagemons) {
    if (members.length >= CREW_SIZE)
      break
    if (!seen.has(base.id))
      members.push({ id: base.id, shiny: false, ultra: false })
  }
  return members
})()

function burst(color = '#fff') {
  if (!reduced.value)
    flash.value = { id: ++uid, color }
}
function shake() {
  if (reduced.value)
    return
  shaking.value = false
  clearTimeout(shakeTimer)
  void nextTick(() => {
    shaking.value = true
    shakeTimer = setTimeout(() => (shaking.value = false), 500)
  })
}
function pulse() {
  if (!reduced.value)
    pulses.value++
}
function impact() {
  score.boom()
  shake()
  pulse()
}

function mixScene() {
  const [music, sfx] = scene.value.mix
  score.mix(music, sfx)
}
function next() {
  if (index.value === SCENES.length - 1)
    return
  score.cut()
  flash.value = null
  index.value++
  mixScene()
}

/** « Passer » : on ne la voit qu'une fois, un doigt ne suffit pas. */
const asking = ref(false)
const stay = ref<HTMLButtonElement | null>(null)
const leave = ref<HTMLButtonElement | null>(null)
const skipButton = ref<HTMLButtonElement | null>(null)
function ask() {
  asking.value = true
  void nextTick(() => stay.value?.focus())
}
function resume() {
  asking.value = false
  void nextTick(() => skipButton.value?.focus({ preventScroll: true }))
}

/** L'image et le son se figent ensemble. */
const visibility = useDocumentVisibility()
const paused = computed(() => asking.value || visibility.value === 'hidden')
watch(paused, on => score.hold(on), { flush: 'sync' })

function close() {
  score.stop(2)
  emit('done')
}

provideAnomalyStage({
  paused,
  score,
  reduced,
  landscape,
  replay: props.replay,
  crew: computed(() => crew),
  heroName: computed(() => t((dex.activeShlagemon?.base ?? allShlagemons[0]).name)),
  averageLevel: computed(() => Math.round(dex.averageLevel)),
  burst,
  shake,
  pulse,
  impact,
  next,
  finish: close,
  canFight: computed(() => false),
})

function back() {
  if (props.replay)
    close()
  else if (asking.value)
    resume()
  else
    ask()
}
useBackLayer(back)

function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.preventDefault()
    e.stopImmediatePropagation()
    if (!e.repeat)
      back()
    return
  }
  if (asking.value && e.key === 'Tab') {
    e.preventDefault()
    const other = document.activeElement === stay.value
      ? leave
      : stay
    other.value?.focus()
    return
  }
  if (e.target instanceof HTMLButtonElement)
    return
  if (e.key === ' ' || e.key === 'Enter')
    e.preventDefault()
}

/** Images chargées d'avance : une image en retard rate sa scène. */
function preload() {
  const sources = [
    ...crew.map(mon => `/shlagemons/${mon.id}/${mon.id}-w512.avif`),
    ...[
      'prof-merdant',
      'ondejeune',
      'caillou',
      'sachatte',
      'pascal-proute',
      'marine-lahaine',
      'eric-zemmerde',
      'jordan-bavardella',
      'donald-trompe',
      'vladimir-putain',
    ]
      .map(id => `/characters/${id}/${id}-w512.avif`),
  ]
  for (const src of sources)
    new Image().src = src
}

onBeforeMount(() => {
  anomaly.finaleShowing = true
  audio.stopLabAmbience()
  audio.stopLabScore()
  score.start()
  mixScene()
})
onMounted(() => {
  window.addEventListener('keydown', onKey, true)
  preload()
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey, true)
  clearTimeout(shakeTimer)
  score.stop(0.5)
  anomaly.finaleShowing = false
  if (panel.current === 'laboratory')
    audio.startLabAmbience()
})
</script>

<template>
  <Teleport to="body">
    <div
      class="anomaly-stage finale"
      :class="{ shaking, 'is-paused': paused }"
      role="dialog"
      aria-modal="true"
      :aria-label="t('components.finale.Cinematic.aria')"
      :data-scene="scene.id"
      @pointerdown="score.wake"
      @click="score.wake"
    >
      <component :is="scene.component" :key="scene.id" />

      <i v-if="flash" :key="flash.id" class="flash" :style="{ background: flash.color }" />
      <i v-if="pulses" :key="`p${pulses}`" class="flash halo" />

      <template v-if="replay">
        <button type="button" class="corner left" :aria-label="t('components.finale.Cinematic.quit')" @click="close">
          <span class="i-carbon-close" aria-hidden="true" />
        </button>
        <button v-if="index < SCENES.length - 1" type="button" class="corner right" :aria-label="t('components.finale.Cinematic.next')" @click="next">
          <span class="i-carbon-skip-forward-filled" aria-hidden="true" />
        </button>
      </template>
      <button v-else ref="skipButton" type="button" class="corner right" :aria-label="t('components.finale.Cinematic.skip.button')" @click="ask">
        <span class="i-carbon-skip-forward-filled" aria-hidden="true" />
      </button>

      <div v-if="asking" class="ask" role="alertdialog" aria-modal="true" aria-labelledby="finale-ask" @click.self="resume">
        <div class="card">
          <p id="finale-ask" class="question">
            {{ t('components.finale.Cinematic.skip.question') }}
          </p>
          <p>{{ t('components.finale.Cinematic.skip.why') }}</p>
          <button ref="stay" type="button" class="answer stay" @click="resume">
            {{ t('components.finale.Cinematic.skip.stay') }}
          </button>
          <button ref="leave" type="button" class="answer" @click="close">
            {{ t('components.finale.Cinematic.skip.leave') }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.flash {
  position: absolute;
  inset: 0;
  z-index: 250;
  pointer-events: none;
  opacity: 0;
  animation: flash 0.5s ease-out;
}
.halo {
  box-shadow: inset 0 0 12cqmin var(--violet);
}
.corner {
  position: absolute;
  top: calc(10px + env(safe-area-inset-top));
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
.left {
  left: calc(10px + env(safe-area-inset-left));
}
.right {
  right: calc(10px + env(safe-area-inset-right));
}
.corner:focus-visible,
.answer:focus-visible {
  outline: 3px solid var(--yellow);
  outline-offset: 2px;
}
.ask {
  position: absolute;
  inset: 0;
  z-index: 400;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgb(0 0 0 / 0.78);
}
.card {
  display: grid;
  gap: 12px;
  width: min(100%, 360px);
  padding: 22px;
  border: 2px solid var(--ink);
  border-radius: 16px;
  background: var(--night);
  text-align: center;
  line-height: 1.4;
}
.question {
  font-family: var(--poster);
  font-size: 26px;
  line-height: 1.2;
}
.answer {
  min-height: 48px;
  border: 2px solid var(--ink);
  border-radius: 12px;
  background: none;
  color: var(--ink);
  font-weight: 700;
  cursor: pointer;
}
.stay {
  border-color: var(--yellow);
  background: var(--yellow);
  color: #111;
}
@keyframes flash {
  from {
    opacity: 0.85;
  }
  to {
    opacity: 0;
  }
}
</style>
