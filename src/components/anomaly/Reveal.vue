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
 * Elle ne se passe pas : le bouton « Passer » fuit puis abandonne. Seuls le
 * soulèvement et le bouton final attendent un geste. Elle n'est validée qu'à la
 * fin, donc un rechargement la rejoue depuis le début.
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

const SCENES = [
  { id: 'capture', component: SceneCapture },
  { id: 'radio', component: SceneRadio },
  { id: 'map', component: SceneMap },
  { id: 'fascists', component: SceneFascists },
  { id: 'contagion', component: SceneContagion },
  { id: 'title', component: SceneTitle },
  { id: 'uprising', component: SceneUprising },
  { id: 'party', component: SceneParty },
  { id: 'merdant', component: SceneMerdant },
] as const
/** Scènes où rien ne doit distraire du geste ou de l'image. */
const QUIET = [
  'capture',
  'uprising',
  'party',
  'merdant',
]
const CREW_SIZE = 34

const root = ref<HTMLElement | null>(null)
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

function next() {
  if (index.value === SCENES.length - 1)
    return
  score.cut()
  flash.value = null
  resetSkip()
  index.value++
}

/** Peut-on enchaîner sur un combat de zone sans rien casser en cours ? */
const canFight = computed(() => !props.replay && !['arena', 'trainerBattle', 'miniGame'].includes(panel.current))

provideAnomalyStage({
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

/* Le bouton « Passer » attrape la fièvre : il fuit, s'énerve, puis abandonne. */
const tries = ref(0)
const skipPosition = ref<Record<string, string>>({})
const showSkip = computed(() => !props.replay && !QUIET.includes(scene.value.id))
function resetSkip() {
  tries.value = 0
  skipPosition.value = {}
}
function dodge(e: Event) {
  e.preventDefault()
  if (tries.value >= 5 || !root.value)
    return
  tries.value++
  const button = e.currentTarget as HTMLElement
  const w = Math.max(0, root.value.clientWidth - 260)
  const h = Math.max(0, root.value.clientHeight - 140)
  button.blur()
  skipPosition.value = {
    right: 'auto',
    bottom: 'auto',
    left: `${10 + Math.random() * w}px`,
    top: `${60 + Math.random() * h}px`,
  }
  score.tone(50 + tries.value * 5, 0.2, { vol: 0.15, cutoff: 900 })
}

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

// Geste / bouton « retour » : ne ferme que la revue.
useBackLayer(close, () => !!props.replay)

/** La cinématique ne se passe pas : on avale les touches, sauf sur ses boutons. */
function onKey(e: KeyboardEvent) {
  if (props.replay && e.key === 'Escape') {
    e.preventDefault()
    e.stopImmediatePropagation()
    close()
    return
  }
  if (e.target instanceof HTMLButtonElement)
    return
  if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape')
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
onBeforeMount(() => score.start())
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey, true)
  clearTimeout(shakeTimer)
  score.stop(0.5)
})
</script>

<template>
  <Teleport to="body">
    <div
      ref="root"
      class="anomaly-stage"
      :class="{ shaking }"
      role="dialog"
      aria-modal="true"
      :aria-label="t('components.anomaly.Reveal.aria')"
      :data-scene="scene.id"
    >
      <component :is="scene.component" :key="scene.id" />

      <i v-if="flash" :key="flash.id" class="flash" :style="{ background: flash.color }" />
      <i v-if="pulses" :key="`p${pulses}`" class="flash halo" />

      <button
        v-if="showSkip"
        type="button"
        class="corner skip"
        :class="{ mad: tries > 0 && tries < 5 }"
        :style="skipPosition"
        @pointerdown="dodge"
        @keydown.enter="dodge"
        @keydown.space="dodge"
      >
        {{ t(`components.anomaly.Reveal.skip.s${tries}`) }}
      </button>
      <template v-if="replay">
        <button type="button" class="corner quit" @click="close">
          <span class="i-carbon-close" aria-hidden="true" />
          {{ t('components.anomaly.Reveal.quit') }}
        </button>
        <button v-if="index < SCENES.length - 1" type="button" class="corner jump" @click="next">
          {{ t('components.anomaly.Reveal.next') }}
        </button>
      </template>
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
  z-index: 300;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 18px;
  border: 2px solid var(--ink);
  border-radius: 99px;
  background: #000;
  color: var(--ink);
  font-weight: 700;
  cursor: pointer;
}
.corner:focus-visible {
  outline: 3px solid var(--yellow);
  outline-offset: 2px;
}
.skip {
  right: 3cqmin;
  bottom: calc(9cqmin + env(safe-area-inset-bottom));
  transition:
    left 0.2s,
    top 0.2s;
}
.skip.mad {
  background: var(--violet);
  animation: anomaly-shake 0.3s infinite;
}
.quit {
  top: calc(12px + env(safe-area-inset-top));
  left: 12px;
}
.jump {
  top: calc(12px + env(safe-area-inset-top));
  right: 12px;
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
