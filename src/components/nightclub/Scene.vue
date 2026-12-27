<script setup lang="ts">
import type { ClubMood } from '~/utils/clubMeter'
import { clubMood, readClubMeter } from '~/utils/clubMeter'
import { changeRecord, startFlow, stepEnvelope, stepFlow } from '~/utils/clubTransition'

/** La piste : néons, boule à facettes, faisceaux, dalles et danseurs calés sur le tempo. */
const props = withDefaults(defineProps<{
  bpm: number
  hue: number
  /** Morceau sur la platine : quand il change, la salle se calme et se renouvelle. */
  record?: string
  /** Ambiance de la salle, 0 à 1 : plus de lumières et de gens quand ça monte. */
  hype?: number
  /** Fige la piste (jeu en pause). */
  paused?: boolean
  /** Le centre est pris par les couloirs : les danseurs se poussent sur les côtés. */
  split?: boolean
  /** Paliers d'enchaînement atteints : chaque nouveau palier fait exploser la salle. */
  cheer?: number
}>(), {
  hype: 0.45,
  paused: false,
  split: false,
  cheer: 0,
  record: '',
})

const { t } = useI18n()
const dex = useShlagedexStore()
const { crowd, reshuffle } = useClubCrowd()
if (!crowd.value.guests.length)
  reshuffle()

/** Les pas possibles selon l'ambiance : on se balance sur un break, on saute sur un drop. */
const MOVES: Record<ClubMood, readonly string[]> = {
  calm: ['sway', 'wiggle'],
  groove: [
    'hop',
    'sway',
    'twist',
    'walk',
    'wiggle',
    'bang',
  ],
  wild: [
    'jump',
    'pump',
    'spin',
    'hop',
    'twist',
    'bang',
  ],
}

/** Phrase musicale en cours : tout le monde change de pas toutes les deux mesures. */
const phrase = ref(0)
const mood = ref<ClubMood>('groove')
/** Ambiance des pas en cours : elle ne change qu'avec la phrase, à l'arrêt. */
const stepMood = ref<ClubMood>('groove')
/** Un morceau est analysé : la salle suit le son au lieu de tourner à vide. */
const live = ref(false)
/** Demi-tours et vrilles : seulement à plein élan. */
const full = ref(false)
/** La relève : les danseurs s'effacent le temps de céder la place. */
const swapping = ref(false)
/** Le disque que la salle suit : en retard sur `props` le temps de se calmer. */
const shown = ref({ bpm: props.bpm, hue: props.hue })

const root = ref<HTMLElement | null>(null)
let flow = startFlow()
let idleAt = 0
let spin = 0
let take = 0
/** Lecture qui tournait au changement de disque : on attend la suivante. */
let oldTake = -1

/** Le nouveau disque est posé : tempo, couleur et danseurs changent d'un coup. */
function apply() {
  shown.value = { bpm: props.bpm, hue: props.hue }
}

watch(() => props.record, () => {
  oldTake = take
  flow = changeRecord(flow)
})

/**
 * Suit le son image par image. Les valeurs qui changent sans arrêt sont posées
 * directement sur les éléments, pour ne pas redessiner toute la piste.
 */
useRafFn(({ delta, timestamp }) => {
  const el = root.value
  if (!el || props.paused)
    return
  if (document.documentElement.classList.contains('reduce-motion')) {
    if (shown.value.bpm !== props.bpm || shown.value.hue !== props.hue) {
      apply()
      reshuffle()
    }
    live.value = false
    return
  }
  const dt = Math.min(100, delta)
  const reading = readClubMeter()
  take = reading?.take ?? take
  const fresh = !!reading && reading.take > oldTake
  const changing = flow.phase === 'settle' || flow.phase === 'swap' || flow.phase === 'wait'

  if (fresh)
    mood.value = clubMood(reading.energy, mood.value)
  else if (!reading)
    mood.value = 'groove'

  const before = flow.phase
  flow = stepFlow(flow, dt, fresh && reading.position >= 0 && reading.bands.some(b => b > 0.1), mood.value === 'calm')
  if (before !== 'swap' && flow.phase === 'swap') {
    swapping.value = true
    full.value = false
  }
  if (before === 'swap' && flow.phase !== 'swap') {
    apply()
    reshuffle()
    swapping.value = false
  }

  const beatMs = 60000 / shown.value.bpm
  const phraseMs = beatMs * 8
  // Pendant la relève, la platine reste branchée : ses barres retombent sans repartir à vide.
  live.value = !!reading || changing
  let next = phrase.value
  let into = 0
  if (fresh) {
    // Calé sur le morceau : un changement de pas tombe sur un premier temps.
    const at = Math.max(0, reading.position)
    next = Math.floor(at / phraseMs)
    into = at % phraseMs
  }
  else {
    if (timestamp - idleAt > phraseMs) {
      idleAt = timestamp
      next++
    }
    into = timestamp - idleAt
  }
  if (next !== phrase.value || flow.phase === 'wait') {
    phrase.value = next
    stepMood.value = mood.value
    full.value = flow.phase === 'play' && flow.amp > 0.95
  }

  const amp = flow.amp * stepEnvelope(into, phraseMs, beatMs)
  const bass = fresh
    ? reading.bass * flow.amp
    : 0
  // Un tour par mesure au tempo du disque, qui freine et relance avec la salle.
  spin = (spin + dt / (beatMs * 4) * 360 * flow.amp) % 360
  el.style.setProperty('--amp', amp.toFixed(3))
  el.style.setProperty('--room', flow.amp.toFixed(3))
  el.style.setProperty('--bass', bass.toFixed(2))
  el.style.setProperty('--energy', (fresh ? reading.energy : 1).toFixed(2))
  el.style.setProperty('--spin', `${spin.toFixed(1)}deg`)
  if (!live.value)
    return
  el.querySelectorAll<HTMLElement>('.eq').forEach((bar, i) => {
    // Les aigus portent moins d’énergie : on les remonte pour que toute la platine vive.
    const level = fresh
      ? Math.min(1, reading.bands[i] * (1.2 + i * 0.2))
      : 0
    bar.style.transform = `scaleY(${Math.max(0.12, level).toFixed(2)})`
  })
})

watch(live, (value) => {
  if (value)
    return
  for (const bar of root.value?.querySelectorAll<HTMLElement>('.eq') ?? [])
    bar.style.transform = ''
})

function move(slot: number): string {
  const moves = MOVES[stepMood.value]
  return `move-${moves[(crowd.value.seed + slot * 3 + phrase.value) % moves.length]}`
}

/** Le principal au centre, le reste de la salle autour. */
const dancers = computed(() => {
  const main = dex.activeShlagemon
  const [a, b, c, d] = crowd.value.dancers
  const center = main
    ? { id: main.base.id, shiny: !!main.isShiny }
    : undefined
  return [c, a, center, b, d]
    .map((mon, slot) => mon
      ? { ...mon, slot }
      : null)
    .filter(v => v !== null)
})

/** Gros enchaînement : toute la salle saute d'un coup, confettis. */
const party = ref(false)
const partyStop = useTimeoutFn(() => party.value = false, 1400, { immediate: false })
watch(() => props.cheer, (value, old) => {
  if (value <= old)
    return
  party.value = true
  partyStop.start()
})

const beat = computed(() => `${60 / shown.value.bpm}s`)
const tiles = Array.from({ length: 40 }, (_, i) => i)
const sparks = Array.from({ length: 14 }, (_, i) => i)
const confetti = Array.from({ length: 24 }, (_, i) => i)
const heads = Array.from({ length: 11 }, (_, i) => i)
const beams = [0, 1, 2, 3]
</script>

<template>
  <div
    ref="root"
    class="club-scene"
    :class="{ 'is-paused': props.paused, 'is-hot': props.hype > 0.75, 'is-warm': props.hype > 0.5, 'is-split': props.split, 'is-party': party, 'is-live': live, 'is-calm': mood === 'calm', 'is-wild': mood === 'wild', 'is-full': full, 'is-swapping': swapping }"
    :style="{ '--tempo': beat, '--hue': shown.hue }"
    aria-hidden="true"
  >
    <div class="beams">
      <i v-for="b in beams" :key="b" class="beam" :class="`beam-${b}`" />
    </div>
    <div class="neon">
      {{ t('components.nightclub.Scene.sign') }}
    </div>
    <div class="ball-wrap">
      <i class="ball-wire" />
      <i class="ball" />
    </div>
    <div class="sparks">
      <i v-for="s in sparks" :key="s" class="spark" :style="{ '--i': s, 'left': `${(s * 37) % 96}%`, 'top': `${(s * 53) % 62}%` }" />
    </div>
    <i class="laser laser-left" />
    <i class="laser laser-right" />
    <div class="booth">
      <div v-for="side in ['left', 'right']" :key="side" class="speaker" :class="side">
        <i class="woofer small" /><i class="woofer" />
      </div>
      <div class="dj">
        <div class="dj-body">
          <CharacterImage id="prof-merdant" alt="" />
          <i class="headphones" />
        </div>
      </div>
      <div class="desk">
        <i class="deck" />
        <span class="plate">
          <b>{{ t('components.nightclub.Scene.dj') }}</b>
          <span class="bars"><i v-for="n in 9" :key="n" class="eq" :style="{ '--n': n }" /></span>
        </span>
        <i class="deck" />
      </div>
    </div>
    <div class="floor">
      <i v-for="i in tiles" :key="i" class="tile" :style="{ '--d': (i * 5 + Math.floor(i / 8)) % 4, '--c': (i * 3) % 4 }" />
    </div>
    <div v-for="(guest, i) in crowd.guests" :key="guest" class="guest" :class="[`guest-${i}`, move(i + 5)]">
      <CharacterImage :id="guest" alt="" />
    </div>
    <div class="dancers">
      <div v-for="d in dancers" :key="d.id" class="dancer" :class="[`slot-${d.slot}`, party || props.hype > 0.9 ? 'move-jump' : move(d.slot)]">
        <ShlagemonImage :id="d.id" alt="" :shiny="d.shiny" :widths="[512]" />
        <i class="shadow" />
      </div>
    </div>
    <i class="smoke" />
    <div class="heads">
      <i v-for="h in heads" :key="h" class="head" :style="{ '--i': h, 'left': `${h * 10 - 4}%` }" />
    </div>
    <div v-if="party" :key="props.cheer" class="confetti">
      <i v-for="c in confetti" :key="c" :style="{ '--i': c, 'left': `${(c * 41) % 98}%` }" />
    </div>
  </div>
</template>

<style scoped>
/* La piste reste sombre dans les deux thèmes : c'est une boîte. */
.club-scene {
  position: relative;
  overflow: hidden;
  isolation: isolate;
  container-type: size;
  --beat: var(--tempo);
  --bass: 0;
  --energy: 1;
  /* Élan des danseurs et de la salle, de 0 (au repos) à 1. */
  --amp: 1;
  --room: 1;
  --turn: 0;
  --flip: 1;
  --spin: 0deg;
  background:
    radial-gradient(120% 70% at 50% 0%, hsl(var(--hue) 70% 22%) 0%, transparent 70%),
    linear-gradient(#0b0616, #150a26 60%, #07040f);
}
.club-scene i {
  display: block;
}
.club-scene.is-full {
  --turn: 1;
  --flip: -1;
}
.is-paused * {
  animation-play-state: paused !important;
}
.beam {
  position: absolute;
  top: -8%;
  left: calc(var(--x) * 1%);
  width: 22cqw;
  height: 95%;
  margin-left: -11cqw;
  transform-origin: 50% 0;
  background: linear-gradient(hsl(var(--h) 100% 65% / 0.55), hsl(var(--h) 100% 60% / 0));
  clip-path: polygon(46% 0, 54% 0, 100% 100%, 0 100%);
  opacity: 0.45;
  animation: sweep calc(var(--beat) * 8) ease-in-out infinite alternate;
}
.beam-0 {
  --x: 8;
  --h: var(--hue);
}
.beam-1 {
  --x: 36;
  --h: calc(var(--hue) + 140);
  animation-delay: calc(var(--beat) * -3);
}
.beam-2 {
  --x: 64;
  --h: calc(var(--hue) + 220);
  animation-delay: calc(var(--beat) * -5);
}
.beam-3 {
  --x: 92;
  --h: calc(var(--hue) + 60);
  animation-delay: calc(var(--beat) * -7);
}
.is-warm .beam {
  opacity: 0.7;
}
.is-hot .beam {
  opacity: 0.95;
  animation-duration: calc(var(--beat) * 4);
}
@keyframes sweep {
  from {
    transform: rotate(calc(-28deg * var(--room)));
  }
  to {
    transform: rotate(calc(28deg * var(--room)));
  }
}
.neon {
  position: absolute;
  top: 7%;
  left: 3%;
  width: 34%;
  text-align: center;
  font-size: clamp(0.7rem, 5cqmin, 2.1rem);
  font-weight: 900;
  font-style: italic;
  letter-spacing: 0.04em;
  color: #fff;
  text-shadow:
    0 0 4px #fff,
    0 0 12px hsl(var(--hue) 100% 62%),
    0 0 28px hsl(var(--hue) 100% 55%);
  transform: rotate(-6deg);
  animation: neon calc(var(--beat) * 2) ease-out infinite;
}
@keyframes neon {
  0% {
    opacity: 1;
  }
  60% {
    opacity: 0.72;
  }
  100% {
    opacity: 1;
  }
}
.ball-wrap {
  position: absolute;
  top: 0;
  left: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  transform: translateX(-50%);
}
.ball-wire {
  width: 2px;
  height: 6cqh;
  background: #777;
}
.ball {
  width: clamp(2rem, 15cqmin, 6rem);
  aspect-ratio: 1;
  border-radius: 50%;
  background:
    radial-gradient(circle at 34% 30%, #ffffffee 0 6%, transparent 30%),
    radial-gradient(circle at 50% 50%, transparent 45%, #0b0616cc 72%),
    repeating-linear-gradient(0deg, #0006 0 1px, transparent 1px 12.5%),
    repeating-linear-gradient(90deg, #dfe6ff 0 9%, #7c86b8 9% 18%, hsl(var(--hue) 80% 72%) 18% 25%);
  box-shadow: 0 0 24px #cfd8ff88;
  animation: spin calc(var(--beat) * 4) linear infinite;
}
@keyframes spin {
  to {
    background-position:
      0 0,
      0 0,
      0 0,
      100% 0;
  }
}
.spark {
  position: absolute;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 8px 2px hsl(calc(var(--hue) + var(--i) * 40) 100% 70%);
  opacity: 0;
  animation: spark calc(var(--beat) * 4) linear infinite;
  animation-delay: calc(var(--beat) * var(--i) / -3);
}
@keyframes spark {
  20% {
    opacity: 0.9;
    transform: translate(10px, 4px);
  }
  45% {
    opacity: 0;
    transform: translate(26px, 10px);
  }
}
/* La cabine : au fond au centre, sous la boule, entre deux murs d'enceintes. */
.booth {
  position: absolute;
  left: 50%;
  bottom: 40%;
  width: 52cqmin;
  height: 40cqmin;
  color: #fff;
  transform: translateX(-50%);
}
.dj {
  position: absolute;
  left: 50%;
  bottom: 7cqmin;
  width: 31cqmin;
  height: 31cqmin;
  margin-left: -15.5cqmin;
  transform-origin: 50% 100%;
  animation: nod var(--beat) ease-in-out infinite;
  filter: drop-shadow(0 0 6px hsl(var(--hue) 100% 65%));
}
.dj-body {
  position: relative;
  width: 100%;
  height: 100%;
}
.headphones {
  position: absolute;
  left: 35%;
  top: 0;
  width: 30%;
  height: 19%;
  border: 0.8cqmin solid #15151c;
  border-bottom: 0;
  border-radius: 50% 50% 0 0;
}
.headphones::before,
.headphones::after {
  content: '';
  position: absolute;
  bottom: -3cqmin;
  width: 2.6cqmin;
  height: 4.6cqmin;
  border-radius: 40%;
  background: hsl(var(--hue) 100% 62%);
  border: 0.5cqmin solid #15151c;
}
.headphones::before {
  left: -1.8cqmin;
}
.headphones::after {
  right: -1.8cqmin;
}
@keyframes nod {
  0%,
  100% {
    transform: translateY(0) rotate(calc(-3deg * var(--room)));
  }
  50% {
    transform: translateY(calc(6% * var(--room))) rotate(calc(4deg * var(--room))) scaleY(calc(1 + -0.05 * var(--room)));
  }
}
.desk {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 10cqmin;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 1.5cqmin;
  border-radius: 1.5cqmin;
  background: linear-gradient(#2a1a48, #0f0820);
  border-top: 2px solid hsl(var(--hue) 100% 65%);
  box-shadow: 0 0 18px hsl(var(--hue) 100% 55% / 0.6);
}
.deck {
  width: 7.5cqmin;
  height: 7.5cqmin;
  border-radius: 50%;
  background:
    linear-gradient(#fff9 0 0) 50% 12% / 0.6cqmin 2cqmin no-repeat,
    radial-gradient(circle, hsl(var(--hue) 100% 65%) 0 18%, #000 22% 60%, #444 64%);
  transform: rotate(var(--spin));
}
.plate {
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: 3.4cqmin;
  font-weight: 900;
  line-height: 1.2;
  white-space: nowrap;
  text-shadow: 0 0 8px hsl(var(--hue) 100% 60%);
}
.bars {
  display: flex;
  gap: 0.6cqmin;
  height: 3.4cqmin;
}
.eq {
  width: 1.4cqmin;
  height: 100%;
  background: hsl(calc(var(--hue) + var(--n) * 18) 100% 62%);
  transform-origin: bottom;
  animation: eq var(--beat) ease-out infinite;
  animation-delay: calc(var(--beat) * var(--n) / -5);
}
@keyframes eq {
  0% {
    transform: scaleY(1);
  }
  60% {
    transform: scaleY(0.2);
  }
  100% {
    transform: scaleY(0.85);
  }
}
.speaker {
  position: absolute;
  bottom: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-evenly;
  width: 12cqmin;
  height: 23cqmin;
  border-radius: 1cqmin;
  background: #100a1e;
  border: 1px solid #fff2;
}
.speaker.left {
  right: calc(100% + 1cqmin);
}
.speaker.right {
  left: calc(100% + 1cqmin);
}
.woofer {
  width: 9cqmin;
  height: 9cqmin;
  border-radius: 50%;
  background: radial-gradient(circle, #555 0 14%, #181820 30% 56%, hsl(var(--hue) 90% 58%) 60% 66%, #222 70%);
  animation: thump var(--beat) ease-out infinite;
}
.woofer.small {
  width: 6cqmin;
  height: 6cqmin;
}
@keyframes thump {
  0% {
    transform: scale(1.18);
  }
  35%,
  100% {
    transform: scale(1);
  }
}
.laser {
  position: absolute;
  top: 34%;
  width: 90cqw;
  height: 2px;
  opacity: 0;
  background: linear-gradient(90deg, hsl(calc(var(--hue) + 160) 100% 65%), transparent);
  box-shadow: 0 0 6px hsl(calc(var(--hue) + 160) 100% 60%);
  animation: laser calc(var(--beat) * 4) ease-in-out infinite alternate;
}
.laser-left {
  left: 0;
  transform-origin: 0 50%;
}
.laser-right {
  right: 0;
  transform-origin: 100% 50%;
  background: linear-gradient(270deg, hsl(calc(var(--hue) + 160) 100% 65%), transparent);
  animation-delay: calc(var(--beat) * -4);
}
.is-warm .laser {
  opacity: 0.85;
}
@keyframes laser {
  from {
    transform: rotate(calc(-22deg * var(--room)));
  }
  to {
    transform: rotate(calc(18deg * var(--room)));
  }
}
.floor {
  position: absolute;
  left: -20%;
  right: -20%;
  bottom: -2%;
  height: 44%;
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  grid-template-rows: repeat(5, 1fr);
  gap: 2px;
  transform: perspective(60cqh) rotateX(46deg);
  transform-origin: 50% 100%;
}
.tile {
  background: hsl(calc(var(--hue) + var(--c) * 90) 90% 55%);
  opacity: 0.16;
  animation: tile calc(var(--beat) * 4) steps(1) infinite;
  animation-delay: calc(var(--beat) * var(--d) * -1);
}
.is-warm .tile {
  animation-name: tile-warm;
}
@keyframes tile {
  0% {
    opacity: 0.55;
  }
  25% {
    opacity: 0.14;
  }
}
@keyframes tile-warm {
  0% {
    opacity: 0.85;
  }
  25% {
    opacity: 0.18;
  }
  50% {
    opacity: 0.45;
  }
  75% {
    opacity: 0.18;
  }
}
.dancers {
  position: absolute;
  inset: auto 0 0;
  height: 56%;
}
.dancer {
  position: absolute;
  bottom: var(--b);
  left: var(--x);
  width: var(--w);
  height: var(--w);
  margin-left: calc(var(--w) / -2);
  transform-origin: 50% 100%;
  filter: drop-shadow(0 0 6px hsl(var(--hue) 100% 60% / 0.55));
}
.shadow {
  position: absolute;
  left: 15%;
  right: 15%;
  bottom: -4px;
  height: 8px;
  border-radius: 50%;
  background: #0009;
  z-index: -1;
}
.slot-0 {
  --x: 13%;
  --b: 36%;
  --w: 22cqmin;
}
.slot-1 {
  --x: 25%;
  --b: 14%;
  --w: 28cqmin;
}
.slot-2 {
  --x: 50%;
  --b: 9%;
  --w: 34cqmin;
  z-index: 2;
}
.slot-3 {
  --x: 75%;
  --b: 13%;
  --w: 28cqmin;
}
.slot-4 {
  --x: 88%;
  --b: 34%;
  --w: 22cqmin;
}
.guest {
  position: absolute;
  width: 17cqmin;
  height: 24cqmin;
  transform-origin: 50% 100%;
}
.guest-0 {
  left: 1%;
  bottom: 30%;
}
.guest-1 {
  right: 1%;
  bottom: 30%;
}
.guest-2 {
  left: 12%;
  bottom: 43%;
  width: 13cqmin;
  height: 18cqmin;
  opacity: 0.8;
}
.guest-3 {
  right: 12%;
  bottom: 43%;
  width: 13cqmin;
  height: 18cqmin;
  opacity: 0.8;
}
.is-split .booth {
  left: 84%;
  bottom: 42%;
  width: 34cqmin;
}
.is-split .speaker {
  display: none;
}
.is-split .slot-0 {
  --x: 7%;
}
.is-split .slot-1 {
  --x: 23%;
  --b: 30%;
}
.is-split .slot-2 {
  --x: 13%;
  --b: 6%;
  --w: 32cqmin;
}
.is-split .slot-3 {
  --x: 83%;
  --b: 8%;
}
.is-split .slot-4 {
  --x: 93%;
}
.is-split .guest-1 {
  right: auto;
  left: 20%;
  bottom: 44%;
}
.is-split .guest-3 {
  display: none;
}

/* Quand le son est analysé, les disques, les barres et les enceintes le suivent. */
.is-live .eq,
.is-live .woofer {
  animation: none;
}
.is-live .woofer {
  transform: scale(calc(1 + var(--bass) * 0.3));
}
.is-live .desk {
  box-shadow: 0 0 calc(8px + var(--bass) * 26px) hsl(var(--hue) 100% 55% / calc(0.35 + var(--bass) * 0.6));
}
.is-live .beams {
  opacity: calc(var(--energy) * var(--energy));
}
/* La grosse caisse soulève la salle, d'autant plus fort que le son est plein. */
.is-live .dancer > :not(.shadow),
.is-live .guest > * {
  transform-origin: 50% 100%;
  translate: 0 calc(var(--bass) * var(--energy) * -9%);
  scale: calc(1 - var(--bass) * 0.04) calc(1 + var(--bass) * var(--energy) * 0.09);
}
/* Sur un break, les pas rapetissent (voir `--amp`) et les lasers s'éteignent. */
.laser {
  transition: opacity 0.6s;
}
.is-calm .laser,
.is-calm .confetti {
  opacity: 0;
}
.dancer,
.guest > * {
  transition: opacity 0.22s;
}
.is-swapping .dancer,
.is-swapping .guest > * {
  opacity: 0;
}
.is-wild .laser {
  opacity: 0.95;
}

/* Les pas de danse : chacun tient sur un ou plusieurs temps du morceau. */
.move-hop {
  animation: hop var(--beat) ease-in-out infinite;
}
.move-jump {
  animation: jump var(--beat) ease-out infinite;
}
.move-sway {
  animation: sway calc(var(--beat) * 2) ease-in-out infinite;
}
.move-twist {
  animation: twist calc(var(--beat) * 4) ease-in-out infinite;
}
.move-bang {
  animation: bang var(--beat) cubic-bezier(0.2, 0.8, 0.4, 1) infinite;
}
.move-walk {
  animation: walk calc(var(--beat) * 4) ease-in-out infinite;
}
.move-spin {
  animation: whirl calc(var(--beat) * 4) ease-in-out infinite;
}
.move-pump {
  animation: pump calc(var(--beat) * 2) ease-in-out infinite;
}
.move-wiggle {
  animation: wiggle calc(var(--beat) * 2) linear infinite;
}
@keyframes hop {
  0%,
  100% {
    transform: translateY(0) scale(calc(1 + 0.09 * var(--amp)), calc(1 + -0.12 * var(--amp)));
  }
  45% {
    transform: translateY(calc(-20% * var(--amp))) scale(calc(1 + -0.06 * var(--amp)), calc(1 + 0.08 * var(--amp)));
  }
}
@keyframes jump {
  0%,
  100% {
    transform: translateY(0) scale(calc(1 + 0.14 * var(--amp)), calc(1 + -0.16 * var(--amp)));
  }
  50% {
    transform: translateY(calc(-42% * var(--amp))) scale(calc(1 + -0.08 * var(--amp)), calc(1 + 0.1 * var(--amp)))
      rotate(calc(6deg * var(--amp)));
  }
}
@keyframes sway {
  0%,
  100% {
    transform: translateX(calc(-12% * var(--amp))) rotate(calc(-14deg * var(--amp)));
  }
  25%,
  75% {
    transform: rotate(0deg) scaleY(calc(1 + -0.1 * var(--amp)));
  }
  50% {
    transform: translateX(calc(12% * var(--amp))) rotate(calc(14deg * var(--amp)));
  }
}
@keyframes twist {
  0%,
  100% {
    transform: scaleX(1);
  }
  12% {
    transform: translateY(calc(-14% * var(--amp))) scaleX(1);
  }
  25% {
    transform: scaleX(1) scaleY(calc(1 + -0.14 * var(--amp)));
  }
  37% {
    transform: translateY(calc(-16% * var(--amp))) scaleX(var(--flip));
  }
  50%,
  75% {
    transform: scaleX(var(--flip)) scaleY(calc(1 + -0.12 * var(--amp)));
  }
  62%,
  87% {
    transform: translateY(calc(-14% * var(--amp))) scaleX(var(--flip));
  }
}
@keyframes bang {
  0% {
    transform: rotate(0deg);
  }
  35% {
    transform: translateY(calc(5% * var(--amp))) skewX(calc(-12deg * var(--amp)))
      scale(calc(1 + 0.1 * var(--amp)), calc(1 + -0.18 * var(--amp)));
  }
  100% {
    transform: rotate(0deg);
  }
}
@keyframes walk {
  0%,
  100% {
    transform: translateX(calc(-30% * var(--amp))) skewX(calc(8deg * var(--amp)));
  }
  12%,
  37% {
    transform: translate(calc(-10% * var(--amp)), calc(-8% * var(--amp))) skewX(calc(-6deg * var(--amp)));
  }
  25% {
    transform: translateX(calc(8% * var(--amp))) skewX(calc(8deg * var(--amp)));
  }
  50% {
    transform: translateX(calc(30% * var(--amp))) skewX(calc(-8deg * var(--amp))) scaleX(var(--flip));
  }
  62%,
  87% {
    transform: translate(calc(8% * var(--amp)), calc(-8% * var(--amp))) scaleX(var(--flip));
  }
  75% {
    transform: translateX(calc(-10% * var(--amp))) scaleX(var(--flip));
  }
}
@keyframes whirl {
  0%,
  100% {
    transform: scale(calc(1 + 0.06 * var(--amp)), calc(1 + -0.08 * var(--amp)));
  }
  25% {
    transform: translateY(calc(-12% * var(--amp)));
  }
  50% {
    transform: scale(calc(1 + 0.06 * var(--amp)), calc(1 + -0.08 * var(--amp)));
  }
  68% {
    transform: translateY(calc(-36% * var(--amp))) rotate(calc(180deg * var(--amp) * var(--turn)));
  }
  86% {
    transform: translateY(calc(-6% * var(--amp))) rotate(calc(360deg * var(--amp) * var(--turn)));
  }
  87% {
    transform: translateY(calc(-4% * var(--amp))) rotate(0deg);
  }
}
@keyframes pump {
  0%,
  50%,
  100% {
    transform: scale(calc(1 + 0.12 * var(--amp)), calc(1 + -0.16 * var(--amp)));
  }
  25% {
    transform: translate(calc(-8% * var(--amp)), calc(-18% * var(--amp))) rotate(calc(-9deg * var(--amp)))
      scale(calc(1 + -0.08 * var(--amp)), calc(1 + 0.14 * var(--amp)));
  }
  75% {
    transform: translate(calc(8% * var(--amp)), calc(-18% * var(--amp))) rotate(calc(9deg * var(--amp)))
      scale(calc(1 + -0.08 * var(--amp)), calc(1 + 0.14 * var(--amp)));
  }
}
@keyframes wiggle {
  0%,
  50%,
  100% {
    transform: rotate(0deg);
  }
  12% {
    transform: rotate(calc(9deg * var(--amp))) skewX(calc(-9deg * var(--amp)));
  }
  37% {
    transform: rotate(calc(-9deg * var(--amp))) skewX(calc(9deg * var(--amp)));
  }
  62% {
    transform: translateY(calc(-12% * var(--amp))) rotate(calc(9deg * var(--amp)));
  }
  87% {
    transform: translateY(calc(-12% * var(--amp))) rotate(calc(-9deg * var(--amp)));
  }
}

.smoke {
  position: absolute;
  left: -20%;
  right: -20%;
  bottom: -6%;
  height: 26%;
  z-index: 3;
  pointer-events: none;
  background:
    radial-gradient(30% 60% at 20% 80%, hsl(var(--hue) 70% 75% / 0.3), transparent),
    radial-gradient(35% 70% at 70% 90%, hsl(calc(var(--hue) + 80) 70% 75% / 0.25), transparent);
  animation: drift calc(var(--beat) * 16) ease-in-out infinite alternate;
}
@keyframes drift {
  from {
    transform: translateX(calc(-10% * var(--room)));
  }
  to {
    transform: translateX(calc(10% * var(--room)));
  }
}
/* Le public au premier plan : des silhouettes, bras levés quand ça chauffe. */
.heads {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 14%;
  z-index: 4;
  pointer-events: none;
  /* Liseré de contre-jour : sans lui, les silhouettes se lisent comme des taches. */
  filter: drop-shadow(0 -1px 0 hsl(var(--hue) 90% 68% / 0.85));
}
.head {
  position: absolute;
  bottom: -2cqmin;
  width: 9cqmin;
  height: 9cqmin;
  border-radius: 50% 50% 30% 30%;
  background: #05020b;
  animation: bob var(--beat) ease-in-out infinite;
  animation-delay: calc(var(--beat) * var(--i) / -7);
}
.head::after {
  content: '';
  position: absolute;
  left: -35%;
  right: -35%;
  top: 80%;
  height: 100%;
  border-radius: 50% 50% 0 0;
  background: inherit;
}
.head::before {
  content: '';
  position: absolute;
  right: -34%;
  bottom: -30%;
  width: 30%;
  height: 125%;
  border-radius: 1rem;
  background: inherit;
  transform: rotate(18deg);
  transform-origin: bottom;
  opacity: 0;
}
.is-warm .head:nth-child(2n)::before,
.is-party .head::before {
  opacity: 1;
}
@keyframes bob {
  50% {
    transform: translateY(calc(-22% * var(--room)));
  }
}
.confetti {
  position: absolute;
  inset: 0;
  z-index: 5;
  pointer-events: none;
}
.confetti i {
  position: absolute;
  top: -4%;
  width: 6px;
  height: 10px;
  background: hsl(calc(var(--i) * 47) 100% 62%);
  animation: fall 1.4s ease-in forwards;
  animation-delay: calc(var(--i) * -0.015s);
}
@keyframes fall {
  to {
    top: 92%;
    transform: rotate(560deg) translateX(14px);
    opacity: 0;
  }
}
</style>
