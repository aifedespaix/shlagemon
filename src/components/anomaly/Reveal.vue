<script setup lang="ts">
import type { CrewMember } from '~/composables/useAnomalyStage'
import { followers, headliners } from '~/data/anomalyFascists'
import { allShlagemons } from '~/data/shlagemons'
import SceneCapture from './scene/Capture.vue'
import SceneContagion from './scene/Contagion.vue'
import SceneFascists from './scene/Fascists.vue'
import SceneMap from './scene/Map.vue'
import SceneMerdant from './scene/Merdant.vue'
import SceneParty from './scene/Party.vue'
import SceneRadio from './scene/Radio.vue'
import SceneTitle from './scene/Title.vue'
import SceneUprising from './scene/Uprising.vue'
import './stage.css'

/**
 * Cinématique d'annonce de l'anomalie, jouée une seule fois quand le Shlagédex
 * est complet : le dernier Shlagémon, l'appel radio, la maladie qui traverse la
 * carte, l'arrivée des fascistes, la contagion, le nom, le soulèvement, la fête,
 * puis Merdant qui part se reposer.
 *
 * Le bouton « passer » (icône en haut à droite) pose d'abord la question, image
 * et son figés. Seuls le soulèvement et le bouton final attendent un geste. Elle
 * n'est validée qu'à la fin, donc un rechargement la rejoue depuis le début.
 *
 * Chaque scène (dossier `scene/`) se met en scène elle-même, en temps de musique,
 * avec les outils de `useAnomalyScene`.
 *
 * Avec `replay` (revue depuis l'aide de l'anomalie), elle se ferme à tout moment
 * (croix ou Échap), saute de scène en scène et ne change rien à la partie.
 */
const props = defineProps<{ replay?: boolean }>()
const emit = defineEmits<{ (e: 'done', id: string): void }>()

const { t } = useI18n()
const anomaly = useAnomalyStore()
const dex = useShlagedexStore()
const panel = useMainPanelStore()
const zone = useZoneStore()
const reduced = useReducedMotion()
const score = useAnomalyScore()
const landscape = useMediaQuery('(orientation: landscape)')

/** `mix` : niveaux de la musique et des bruitages, en dB, réglés à la mesure (LUFS). */
const SCENES = [
  {
    id: 'capture',
    component: SceneCapture,
    mix: [-8.5, 0.5],
  },
  {
    id: 'radio',
    component: SceneRadio,
    mix: [-9.5, 3],
  },
  {
    id: 'map',
    component: SceneMap,
    mix: [-9.5, -0.5],
  },
  {
    id: 'fascists',
    component: SceneFascists,
    mix: [-7, -1.5],
  },
  {
    id: 'contagion',
    component: SceneContagion,
    mix: [-6.5, 11],
  },
  {
    id: 'title',
    component: SceneTitle,
    mix: [-5.5, -3.5],
  },
  {
    id: 'uprising',
    component: SceneUprising,
    mix: [-5.5, -3],
  },
  {
    id: 'party',
    component: SceneParty,
    mix: [-4.5, 0],
  },
  {
    id: 'merdant',
    component: SceneMerdant,
    mix: [-4.5, -1.5],
  },
] as const
const CREW_SIZE = 34

const index = ref(0)
const scene = computed(() => SCENES[index.value])
const shaking = ref(false)
const flash = ref<{ id: number, color: string } | null>(null)
const pulses = ref(0)
let shakeTimer: ReturnType<typeof setTimeout> | undefined
let uid = 0

/** Figé à l'ouverture : la partie peut continuer de bouger derrière. */
const crew: CrewMember[] = (() => {
  const seen = new Set<string>()
  const active = dex.activeShlagemon
  const owned = [...dex.shlagemons].sort((a, b) => b.lvl - a.lvl)
  const mons = active
    ? [active, ...owned]
    : owned
  const members: CrewMember[] = []
  for (const mon of mons) {
    if (seen.has(mon.base.id))
      continue
    seen.add(mon.base.id)
    members.push({ id: mon.base.id, shiny: mon.isShiny, ultra: !!mon.isUltra })
    if (members.length === CREW_SIZE)
      break
  }
  for (const base of allShlagemons) {
    if (members.length === CREW_SIZE)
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

/** Peut-on enchaîner sur un combat de zone sans rien casser en cours ? */
const canFight = computed(() => !props.replay && !['arena', 'trainerBattle', 'miniGame'].includes(panel.current))

/** « Passer la cinématique ? » : on ne la voit qu'une fois, un doigt ne suffit pas. */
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

/** L'image et le son se figent ensemble, pour repartir au même temps. */
const visibility = useDocumentVisibility()
const paused = computed(() => asking.value || visibility.value === 'hidden')
watch(paused, on => score.hold(on), { flush: 'sync' })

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
  finish,
  canFight,
})

function close() {
  score.stop(2)
  emit('done', 'anomalyReveal')
}

function finish() {
  const fight = canFight.value
  if (!props.replay)
    anomaly.activate()
  close()
  if (!fight)
    return
  if (zone.current.type !== 'sauvage') {
    const wild = zone.getZoneForLevel(dex.highestLevel)
    if (wild)
      zone.setZone(wild.id)
  }
  if (zone.current.type === 'sauvage')
    panel.showBattle()
}

/** « Retour » : ferme la revue, sinon pose la question (ou y répond « je reste »). */
function back() {
  if (props.replay)
    close()
  else if (asking.value)
    resume()
  else
    ask()
}
useBackLayer(back)

/** On avale les touches, sauf sur les boutons de la cinématique. */
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    e.preventDefault()
    e.stopImmediatePropagation()
    if (!e.repeat)
      back()
    return
  }
  // La question garde le clavier : on passe d'un bouton à l'autre.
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

/** Chargées d'avance : une image qui arrive après sa scène ne sert à rien. */
function preload() {
  const sources = [
    '/anomaly/atlas.webp',
    ...[
      'mairiousse',
      ...crew.map(mon => mon.id),
    ].map(id => `/shlagemons/${id}/${id}-w512.avif`),
    ...[
      'prof-merdant',
      ...[
        ...headliners,
        ...followers,
      ].filter(f => !f.icon).map(f => f.id),
    ]
      .map(id => `/characters/${id}/${id}-w512.avif`),
  ]
  for (const src of sources)
    new Image().src = src
}

onMounted(() => {
  window.addEventListener('keydown', onKey, true)
  preload()
})
// Avant le montage de la première scène, qui joue ses sons dès qu'elle arrive.
onBeforeMount(() => {
  score.start()
  mixScene()
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey, true)
  clearTimeout(shakeTimer)
  score.stop(0.5)
})
</script>

<template>
  <Teleport to="body">
    <div
      class="anomaly-stage"
      :class="{ shaking, 'is-paused': paused }"
      role="dialog"
      aria-modal="true"
      :aria-label="t('components.anomaly.Reveal.aria')"
      :data-scene="scene.id"
      @pointerdown="score.wake"
      @click="score.wake"
    >
      <component :is="scene.component" :key="scene.id" />

      <i v-if="flash" :key="flash.id" class="flash" :style="{ background: flash.color }" />
      <i v-if="pulses" :key="`p${pulses}`" class="flash halo" />

      <template v-if="replay">
        <button type="button" class="corner left" :aria-label="t('components.anomaly.Reveal.quit')" :title="t('components.anomaly.Reveal.quit')" @click="close">
          <span class="i-carbon-close" aria-hidden="true" />
        </button>
        <button v-if="index < SCENES.length - 1" type="button" class="corner right jump" :aria-label="t('components.anomaly.Reveal.next')" :title="t('components.anomaly.Reveal.next')" @click="next">
          <span class="i-carbon-skip-forward-filled" aria-hidden="true" />
        </button>
      </template>
      <button v-else ref="skipButton" type="button" class="corner right skip" :aria-label="t('components.anomaly.Reveal.skip.button')" :title="t('components.anomaly.Reveal.skip.button')" @click="ask">
        <span class="i-carbon-skip-forward-filled" aria-hidden="true" />
      </button>

      <div v-if="asking" class="ask" role="alertdialog" aria-modal="true" aria-labelledby="anomaly-ask" aria-describedby="anomaly-ask-why" @click.self="resume">
        <div class="card">
          <p id="anomaly-ask" class="question">
            {{ t('components.anomaly.Reveal.skip.question') }}
          </p>
          <p id="anomaly-ask-why">
            {{ t('components.anomaly.Reveal.skip.why') }}
          </p>
          <button ref="stay" type="button" class="answer stay" @click="resume">
            {{ t('components.anomaly.Reveal.skip.stay') }}
          </button>
          <button ref="leave" type="button" class="answer" @click="finish">
            {{ t('components.anomaly.Reveal.skip.leave') }}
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
  font-size: 22px;
  font-weight: 800;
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
