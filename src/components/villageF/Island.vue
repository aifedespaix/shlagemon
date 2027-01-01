<script lang="ts">
/** Ce que l'île retient d'une visite à l'autre : le lieu d'où l'on revient, et les fanions déjà hissés. */
</script>

<script setup lang="ts">
import type { VfMissionId } from '~/data/villageF'
import { VF_CAPTURES_NEEDED, VF_MISSIONS, VF_TAGS_MAX, VF_WINS_NEEDED, vfGuards, vfWildZone } from '~/data/villageF'
import { zonesData } from '~/data/zones'
import '../finale/finale.css'

/**
 * Le Village F vu d'en haut : cinq lieux où aller, un ponton pour rentrer, le
 * village à libérer en haut, et en bas une seule chose à faire ensuite, dite par
 * Ondejeune. Le Shlagémon du joueur se tient là où il faut aller.
 */
const emit = defineEmits<{
  open: [view: { name: 'radio' | 'raid' | 'douane' | 'tags', mission: VfMissionId } | { name: 'room' }]
  /** Le ponton : on rentre comme par « Quitter l'île ». */
  leave: []
}>()
let cameFrom = ''
let flown: Set<string> | null = null

const target = defineModel<VfMissionId>('target', { required: true })

const k = 'components.villageF.Island'
const vf = useVillageFStore()
const quests = useQuests()
const { t } = useI18n()

const audio = useAudioStore()
const hero = computed(() => useShlagedexStore().activeShlagemon)

type PlaceId = 'radio' | 'douane' | 'wall' | 'room' | 'boat' | 'pier'

const towns = computed(() => VF_MISSIONS.map(({ id, village }) => ({
  id,
  name: t(zonesData.find(z => z.id === village)!.name),
  short: t(`components.panel.VillageF.tab.${id}`),
  stars: vf.raid[id] ?? 0,
})))

const mission = computed(() => {
  const id = target.value
  return {
    id,
    zone: vfWildZone(id, zonesData),
    heard: !!vf.radio[id],
    wins: vf.wins[id] ?? 0,
    captures: vf.captures[id] ?? 0,
    ready: vf.ready(id),
    stars: vf.raid[id] ?? 0,
    guards: vfGuards(id),
    guardsNow: vfGuards(id, vf.customs[id] ?? 0),
    tags: vf.tags[id] ?? 0,
  }
})
const zoneName = computed(() => t(zonesData.find(z => z.id === mission.value.zone)!.name))

/** Ce qu'il reste à faire pour le village choisi. */
const step = computed<'radio' | 'ground' | 'boat' | 'next' | 'done'>(() => {
  const m = mission.value
  if (m.stars) {
    return towns.value.some(town => !town.stars)
      ? 'next'
      : 'done'
  }
  if (!m.heard)
    return 'radio'
  return m.ready ? 'boat' : 'ground'
})
const STEPS = ['radio', 'ground', 'boat'] as const
const stepIndex = computed(() => {
  const i = STEPS.indexOf(step.value as typeof STEPS[number])
  return i < 0
    ? STEPS.length
    : i
})

/** L'affiche du village : elle s'ouvre seule la première fois qu'on le vise. */
const board = ref(false)
const paused = inject('vf-paused', ref(false))
watch([target, paused], () => {
  if (!vf.briefed[target.value] && !vf.raid[target.value] && !paused.value)
    board.value = true
}, { immediate: true })
watch(board, (open) => {
  if (!open)
    vf.briefed = { ...vf.briefed, [target.value]: true }
})

/** Refus d'un lieu : Ondejeune le dit à la place de l'objectif, quelques secondes. */
const refusal = ref('')
const shaken = ref<PlaceId | ''>('')
const { start: forget, stop: keep } = useTimeoutFn(() => (refusal.value = ''), 3500, { immediate: false })
function refuse(id: PlaceId, text: string) {
  keep()
  refusal.value = text
  shaken.value = ''
  void nextTick(() => (shaken.value = id))
  audio.playSynthSfx('vfDeny')
  forget()
}
watch([target, step], () => (refusal.value = ''))

const places = computed(() => {
  const m = mission.value
  const prep = !m.heard || !!m.stars
  return ([
    {
      id: 'radio',
      locked: false,
      done: m.heard,
      note: '',
    },
    {
      id: 'douane',
      locked: prep,
      done: false,
      note: prep
        ? ''
        : m.guardsNow === m.guards
          ? t(`${k}.guards`, { n: m.guards })
          : t(`${k}.guardsChange`, { before: m.guards, after: m.guardsNow }),
    },
    {
      id: 'wall',
      locked: prep,
      done: m.tags >= VF_TAGS_MAX,
      note: prep
        ? ''
        : t(`${k}.tags`, {
            n: Math.min(m.tags, VF_TAGS_MAX),
            max: VF_TAGS_MAX,
          }),
    },
    {
      id: 'room',
      locked: false,
      done: false,
      note: '',
    },
    {
      id: 'boat',
      locked: !m.ready && !m.stars,
      done: !!m.stars,
      note: m.stars
        ? '★'.repeat(m.stars) + '☆'.repeat(3 - m.stars)
        : '',
    },
    {
      id: 'pier',
      locked: false,
      done: false,
      note: '',
    },
  ] as { id: PlaceId, locked: boolean, done: boolean, note: string }[]).map(p => ({
    ...p,
    next: (step.value === 'radio' && p.id === 'radio') || (step.value === 'boat' && p.id === 'boat'),
  }))
})

/** Le lieu d'où l'on revient fait signe en rouvrant l'île. */
const from = ref(cameFrom)

/** Là où se tient le Shlagémon du joueur : il marche quand l'étape change. */
const stand = computed(() => step.value === 'ground'
  ? 'pier'
  : step.value === 'boat' || step.value === 'radio'
    ? step.value
    : 'home')

/** Un village repris depuis la dernière visite : son fanion monte au mât. */
const freed = computed(() => towns.value.filter(town => town.stars).map(town => town.id as string))
const hoist = ref(false)
onMounted(() => {
  cameFrom = ''
  hoist.value = !!flown && freed.value.some(id => !flown!.has(id))
  if (hoist.value)
    audio.playSynthSfx('vfFlag')
  flown = new Set(freed.value)
})

function pick(id: VfMissionId) {
  if (target.value !== id)
    audio.playSynthSfx('vfTap')
  target.value = id
}

function visit(id: PlaceId, locked: boolean) {
  const m = mission.value
  if (locked) {
    if (!m.heard) {
      refuse(id, t(`${k}.refuse.radio`))
    }
    else if (id === 'boat') {
      refuse(id, t(`${k}.refuse.boat`, {
        wins: m.wins,
        winsMax: VF_WINS_NEEDED,
        caps: m.captures,
        capsMax: VF_CAPTURES_NEEDED,
        zone: zoneName.value,
      }))
    }
    else {
      refuse(id, t(`${k}.refuse.freed`))
    }
    return
  }
  if (id === 'pier') {
    emit('leave')
    return
  }
  cameFrom = id
  if (id === 'room') {
    emit('open', { name: 'room' })
  }
  else {
    emit('open', {
      name: id === 'wall'
        ? 'tags'
        : id === 'boat'
          ? 'raid'
          : id,
      mission: m.id,
    })
  }
}

function act() {
  const m = mission.value
  if (step.value === 'ground') {
    quests.go({ kind: 'zone', zone: m.zone })
  }
  else if (step.value === 'next') {
    target.value = towns.value.find(town => !town.stars)!.id
  }
  else if (step.value === 'radio') {
    cameFrom = 'radio'
    emit('open', { name: 'radio', mission: m.id })
  }
  else {
    cameFrom = 'boat'
    emit('open', { name: 'raid', mission: m.id })
  }
}
</script>

<template>
  <div class="island">
    <div class="towns" role="group" :aria-label="t(`${k}.towns`)">
      <button
        v-for="town in towns"
        :key="town.id"
        type="button"
        class="town"
        :class="{ 'town--on': town.id === target, 'town--free': town.stars }"
        :aria-pressed="town.id === target"
        :aria-label="town.name"
        :data-test="`vf-town-${town.id}`"
        @click="pick(town.id)"
      >
        <span :class="town.stars ? 'i-mdi:check-circle' : 'i-mdi:flag'" aria-hidden="true" />
        <span class="town__name">{{ town.name }}</span>
        <span class="town__short">{{ town.short }}</span>
      </button>
      <button v-tooltip="t(`${k}.board`)" type="button" class="town town--board" :aria-label="t(`${k}.board`)" data-test="vf-board" @click="board = true">
        <span class="i-mdi:bulletin-board" aria-hidden="true" />
      </button>
    </div>

    <div class="land">
      <div class="map">
        <svg v-for="shape in ['tall', 'wide'] as const" :key="shape" class="map__ground" :class="`map__ground--${shape}`" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <template v-if="shape === 'tall'">
            <path class="map__foam" d="M9 7Q30 1 52 5T91 9Q98 22 95 40T95 64Q93 73 80 74T59 77Q50 80 38 79T13 77Q4 73 6 62T5 34Q2 16 9 7z" />
            <path class="map__shore" d="M9 7Q30 1 52 5T91 9Q98 22 95 40T95 64Q93 73 80 74T59 77Q50 80 38 79T13 77Q4 73 6 62T5 34Q2 16 9 7z" />
            <path class="map__grass" d="M12 11Q31 5 52 9T88 13Q94 24 91 40T91 62Q89 69 78 70T55 73Q48 76 38 75T16 73Q9 70 10 60T9 34Q7 18 12 11z" />
            <path class="map__patch" d="M14 60q10-5 20 1t-2 9-18-10zM56 14q14-4 26 1t-8 7-18-8zM60 46q8-3 14 1t-6 5-8-6z" />
            <path class="map__path" d="M25 77Q20 66 26 56Q18 38 26 29Q50 12 70 34Q86 46 74 64M34 56Q54 54 68 63" />
          </template>
          <template v-else>
            <path class="map__foam" d="M6 12Q28 2 50 7T90 10Q97 18 95 34T84 50Q77 58 78 72T66 93Q48 97 34 93Q21 90 20 78T8 62Q3 50 5 36T6 12z" />
            <path class="map__shore" d="M6 12Q28 2 50 7T90 10Q97 18 95 34T84 50Q77 58 78 72T66 93Q48 97 34 93Q21 90 20 78T8 62Q3 50 5 36T6 12z" />
            <path class="map__grass" d="M8 16Q28 7 50 12T88 15Q94 21 92 33T82 46Q74 55 75 70T64 88Q48 91 35 88Q24 85 23 74T11 58Q6 48 7 36T8 16z" />
            <path class="map__patch" d="M24 24q8-5 14 0t-4 8-10-8zM42 74q8-4 14 1t-5 7-9-8zM66 18q9-4 16 1t-6 7-10-8z" />
            <path class="map__path" d="M12 72Q12 54 15 46Q20 62 30 80Q40 60 45 42Q58 44 62 78Q74 84 82 76M22 44Q34 38 40 42" />
          </template>
        </svg>

        <VillageFDecor kind="pine" class="deco pine-a" />
        <VillageFDecor kind="pine" class="deco pine-b" />
        <VillageFDecor kind="pine" class="deco pine-c" />
        <VillageFDecor kind="rock" class="deco rock-a" />
        <VillageFDecor kind="rock" class="deco rock-b" />
        <VillageFDecor kind="linen" class="deco linen" />
        <VillageFDecor kind="mast" class="deco mast" :flags="freed.length" :hoist="hoist" />
        <VillageFDecor :kind="step === 'done' ? 'table' : 'pot'" class="deco camp" :class="{ 'camp--party': step === 'done' }" />

        <button
          v-for="p in places"
          :key="p.id"
          type="button"
          class="spot"
          :class="[`spot--${p.id}`, { 'spot--locked': p.locked, 'spot--next': p.next, 'spot--shaken': shaken === p.id, 'spot--left': from === p.id }]"
          :aria-disabled="p.locked"
          :data-test="`vf-place-${p.id}`"
          @click="visit(p.id, p.locked)"
        >
          <span v-if="p.next" class="spot__pin i-mdi:map-marker" aria-hidden="true" />
          <VillageFPlace :kind="p.id" />
          <span class="spot__sign">
            <span v-if="p.locked" class="i-mdi:lock" aria-hidden="true" />
            <span v-else-if="p.done" class="i-mdi:check-bold" aria-hidden="true" />
            <span v-else-if="p.id === 'pier'" class="i-mdi:arrow-left" aria-hidden="true" />
            {{ t(`${k}.place.${p.id}`) }}
          </span>
          <span v-if="p.note" class="spot__note">{{ p.note }}</span>
        </button>

        <div v-if="hero" class="hero" :class="`hero--${stand}`" aria-hidden="true">
          <ShlagemonImage :id="hero.base.id" :key="stand" alt="" :shiny="hero.isShiny" :ultra="!!hero.isUltra" class="hero__img" />
        </div>
        <div v-if="hoist" class="confetti" aria-hidden="true">
          <i v-for="i in 14" :key="i" :style="{ '--a': `${i * 25.7}deg`, '--c': ['#ffd23f', '#e1122f', '#2fbf71', '#6a4fb0'][i % 4] }" />
        </div>
      </div>
    </div>

    <div class="goal" :class="{ 'goal--no': refusal }">
      <img class="goal__face" src="/characters/ondejeune/ondejeune-w512.webp" alt="Ondejeune">
      <div class="goal__body" aria-live="polite">
        <p :key="refusal || step" class="goal__line">
          {{ refusal || t(`${k}.line.${step}`, { zone: zoneName, wins: mission.wins, winsMax: VF_WINS_NEEDED, caps: mission.captures, capsMax: VF_CAPTURES_NEEDED }) }}
        </p>
        <ol v-if="step !== 'done'" class="goal__steps" :aria-label="t(`${k}.progress`, { n: Math.min(stepIndex + 1, STEPS.length), max: STEPS.length })">
          <li v-for="(s, i) in STEPS" :key="s" :class="{ done: i < stepIndex, now: i === stepIndex }">
            <span v-if="i < stepIndex" class="i-mdi:check-bold" aria-hidden="true" />{{ t(`${k}.step.${s}`) }}
          </li>
        </ol>
      </div>
      <UiButton v-if="step !== 'done'" class="goal__go min-h-11" variant="plain" :tone="step === 'boat' ? 'boss' : 'brand'" native-type="button" data-test="vf-go" @click="act">
        {{ t(`${k}.go.${step}`) }}
      </UiButton>
    </div>
    <VillageFBoard v-model="board" :mission="target" />
  </div>
</template>

<style scoped>
.island {
  --ink: #15131c;
  --paper: #fbf9f4;
  --sea: #5fb0d3;
  --foam: #c9ecf7;
  --sand: #f3dc9d;
  --grass: #93c465;
  --patch: #7fb454;
  --track: #fbeec6;
  container: island / size;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-height: 0;
  flex: 1;
  width: 100%;
  max-width: 64rem;
  margin: 0 auto;
  padding: 0 0.25rem 0.25rem;
}
:global(html.dark .island) {
  --sea: #1b4263;
  --foam: #3f7597;
  --sand: #a08a5c;
  --grass: #47764d;
  --patch: #3c6743;
  --track: #c9bb8c;
}
.towns {
  display: flex;
  gap: 0.375rem;
}
.town {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  min-width: 0;
  flex: 1;
  height: 2.5rem;
  padding: 0 0.375rem;
  border: 3px solid var(--ink);
  border-radius: 0.625rem;
  background: #d9d4cc;
  color: var(--ink);
  font-size: 0.8125rem;
  font-weight: 800;
  cursor: pointer;
}
.town--board {
  flex: 0 0 2.75rem;
}
.town--board > span:first-child {
  color: var(--ink);
}
.town > span:first-child {
  flex: none;
  color: #c2102c;
  font-size: 1.125rem;
}
.town--free > span:first-child {
  color: #15803d;
}
.town--on {
  background: #ffd23f;
}
.town__name,
.town__short {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.town__short {
  display: none;
}
.land {
  container: land / size;
  position: relative;
  min-height: 0;
  flex: 1;
  overflow: hidden;
  border: 3px solid var(--ink);
  border-radius: 0.875rem;
  background: var(--sea);
}
.map,
.map__ground {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.map__ground--wide {
  display: none;
}
.map__foam {
  fill: none;
  stroke: var(--foam);
  stroke-width: 18;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}
.map__shore {
  fill: var(--sand);
  stroke: var(--ink);
  stroke-width: 3;
  vector-effect: non-scaling-stroke;
}
.map__grass {
  fill: var(--grass);
}
.map__patch {
  fill: var(--patch);
}
.map__path {
  fill: none;
  stroke: var(--track);
  stroke-width: 7;
  stroke-linecap: round;
  stroke-dasharray: 1 12;
  vector-effect: non-scaling-stroke;
}

/* ---- Places, portrait ---- */
.spot,
.deco,
.hero,
.confetti {
  position: absolute;
  left: var(--x);
  top: var(--y);
}
.deco {
  width: var(--w);
  transform: translate(-50%, -50%);
  pointer-events: none;
}
.spot {
  --w: min(36cqw, 25cqh, 11rem);
  display: flex;
  flex-direction: column;
  align-items: center;
  width: var(--w);
  transform: translate(-50%, -55%);
  border: 0;
  background: none;
  padding: 0;
  color: var(--ink);
  cursor: pointer;
  transition: transform 0.12s ease;
}
.spot:active {
  transform: translate(-50%, -55%) scale(0.95);
}
.spot:focus-visible {
  outline: 3px solid #fff;
  outline-offset: 2px;
  border-radius: 0.5rem;
}
@media (hover: hover) {
  .spot:hover {
    transform: translate(-50%, -58%);
  }
}
.spot--radio {
  --x: 25%;
  --y: 19%;
}
.spot--wall {
  --x: 74%;
  --y: 25%;
}
.spot--douane {
  --x: 26%;
  --y: 47%;
}
.spot--room {
  --x: 74%;
  --y: 55%;
}
.spot--boat {
  --x: 78%;
  --y: 86%;
}
.spot--pier {
  --x: 26%;
  --y: 86%;
}
.pine-a {
  --x: 50%;
  --y: 12%;
  --w: min(11cqw, 9cqh);
}
.pine-b {
  --x: 89%;
  --y: 42%;
  --w: min(10cqw, 8cqh);
}
.pine-c {
  --x: 12%;
  --y: 67%;
  --w: min(12cqw, 10cqh);
}
.rock-a {
  --x: 95%;
  --y: 72%;
  --w: min(8cqw, 7cqh);
}
.rock-b {
  --x: 50%;
  --y: 93%;
  --w: min(7cqw, 6cqh);
}
.linen {
  --x: 31%;
  --y: 69%;
  --w: min(24cqw, 22cqh);
}
.mast {
  --x: 51%;
  --y: 37%;
  --w: min(13cqw, 11cqh);
}
.camp {
  --x: 52%;
  --y: 67%;
  --w: min(13cqw, 12cqh);
}
.camp--party {
  --w: min(24cqw, 21cqh);
}
.confetti {
  --x: 51%;
  --y: 30%;
}
.hero {
  --w: min(16cqw, 13cqh);
  width: var(--w);
  aspect-ratio: 1;
  translate: -50% -60%;
  pointer-events: none;
  transition:
    left 0.6s ease-in-out,
    top 0.6s ease-in-out;
}
.hero__img {
  width: 100%;
  height: 100%;
  animation: waddle 0.3s ease-in-out 2;
}
.hero--radio {
  --x: 47%;
  --y: 24%;
}
.hero--pier {
  --x: 42%;
  --y: 72%;
}
.hero--boat {
  --x: 56%;
  --y: 77%;
}
.hero--home {
  --x: 52%;
  --y: 56%;
}

/* ---- Places, paysage ---- */
@container land (min-aspect-ratio: 1/1) {
  .map__ground--tall {
    display: none;
  }
  .map__ground--wide {
    display: block;
  }
  .spot {
    --w: min(18cqw, 33cqh, 11rem);
  }
  .spot--radio {
    --x: 15%;
    --y: 33%;
  }
  .spot--douane {
    --x: 32%;
    --y: 69%;
  }
  .spot--wall {
    --x: 43%;
    --y: 30%;
  }
  .spot--room {
    --x: 62%;
    --y: 67%;
  }
  .spot--boat {
    --x: 87%;
    --y: 75%;
  }
  .spot--pier {
    --x: 10%;
    --y: 82%;
  }
  .pine-a {
    --x: 60%;
    --y: 22%;
    --w: 11cqh;
  }
  .pine-b {
    --x: 91%;
    --y: 34%;
    --w: 13cqh;
  }
  .pine-c {
    --x: 72%;
    --y: 46%;
    --w: 10cqh;
  }
  .rock-a {
    --x: 97%;
    --y: 55%;
    --w: 8cqh;
  }
  .rock-b {
    --x: 21%;
    --y: 94%;
    --w: 8cqh;
  }
  .linen {
    --x: 80%;
    --y: 21%;
    --w: 24cqh;
  }
  .mast {
    --x: 67%;
    --y: 30%;
    --w: 16cqh;
  }
  .camp {
    --x: 47%;
    --y: 75%;
    --w: 14cqh;
  }
  .camp--party {
    --w: 25cqh;
  }
  .confetti {
    --x: 68%;
    --y: 20%;
  }
  .hero {
    --w: 17cqh;
  }
  .hero--radio {
    --x: 27%;
    --y: 40%;
  }
  .hero--pier {
    --x: 20%;
    --y: 68%;
  }
  .hero--boat {
    --x: 76%;
    --y: 68%;
  }
  .hero--home {
    --x: 52%;
    --y: 54%;
  }
}

/* ---- États d'un lieu ---- */
.spot--locked :deep(.place-art) {
  filter: grayscale(1) brightness(1.1) contrast(0.7);
}
.spot__sign {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  margin-top: -0.25rem;
  padding: 0.125rem 0.5rem;
  border: 2.5px solid var(--ink);
  border-radius: 0.4375rem;
  background: var(--paper);
  font-size: 0.8125rem;
  font-weight: 800;
  line-height: 1.2;
  white-space: nowrap;
}
.spot--locked .spot__sign {
  background: #d9d4cc;
}
.spot--next .spot__sign {
  background: #ffd23f;
}
.spot__note {
  margin-top: 0.125rem;
  padding: 0 0.375rem;
  border-radius: 0.25rem;
  background: var(--ink);
  color: var(--paper);
  font-size: 0.6875rem;
  font-weight: 700;
  line-height: 1.4;
  white-space: nowrap;
}
.spot__pin {
  position: absolute;
  top: -1.5rem;
  z-index: 1;
  color: #e1122f;
  font-size: 2rem;
  filter: drop-shadow(0 2px 0 var(--ink));
  animation: pin 0.3s ease-out 6 alternate;
}
.spot--shaken {
  animation: refuse 0.28s linear;
}
.spot--left .spot__sign {
  animation: hello 0.4s cubic-bezier(0.3, 1.6, 0.5, 1) 0.15s;
}

.confetti i {
  position: absolute;
  width: 8px;
  height: 12px;
  background: var(--c);
  opacity: 0;
  animation: burst 1s cubic-bezier(0.1, 0.7, 0.4, 1) 1s;
}

/* ---- Ce qu'il reste à faire, dit par Ondejeune ---- */
.goal {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.5rem 0.625rem;
  padding: 0.5rem 0.625rem;
  border: 3px solid var(--ink);
  border-radius: 0.875rem;
  background: var(--paper);
  color: var(--ink);
}
.goal--no {
  background: #ffe1e1;
}
.goal__face {
  width: 3.5rem;
  height: 3.5rem;
  border: 2.5px solid var(--ink);
  border-radius: 999px;
  object-fit: cover;
  object-position: top;
  background: #ffd23f;
}
.goal__body {
  min-width: 0;
}
.goal__line {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 700;
  line-height: 1.25;
  animation: say 0.2s ease-out;
}
.goal__steps {
  display: flex;
  gap: 0.25rem;
  margin: 0.375rem 0 0;
  padding: 0;
  list-style: none;
}
.goal__steps li {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 0.125rem;
  padding-top: 0.125rem;
  border-top: 5px solid #cfc9bf;
  color: #625d6b;
  font-size: 0.75rem;
  font-weight: 700;
}
.goal__steps li.done {
  border-top-color: #16a34a;
  color: #15803d;
}
.goal__steps li.now {
  border-top-color: #e1122f;
  color: var(--ink);
  font-weight: 900;
}
/* Étroit : l'action passe sous le texte, sur toute la largeur. */
@container island (max-width: 30rem) {
  .goal {
    grid-template-columns: auto minmax(0, 1fr);
  }
  .goal__go {
    grid-column: 1 / -1;
    width: 100%;
  }
}
@container island (max-width: 25rem) {
  .town__name {
    display: none;
  }
  .town__short {
    display: block;
  }
}
@container land (max-height: 16rem) {
  .spot__note {
    display: none;
  }
}
@container island (max-height: 26rem) {
  .goal {
    grid-template-columns: minmax(0, 1fr) auto;
    padding: 0.25rem 0.375rem;
  }
  .goal__face,
  .goal__steps,
  .spot__note,
  .linen,
  .rock-b,
  .camp,
  .spot--pier,
  .pine-a,
  .pine-c {
    display: none;
  }
  .goal__line {
    font-size: 0.8125rem;
    line-height: 1.15;
  }
  .goal__go {
    grid-column: auto;
    width: auto;
  }
  .spot {
    --w: min(19cqw, 36cqh);
  }
  .spot__sign {
    padding: 0 0.3125rem;
    font-size: 0.6875rem;
  }
  .hero {
    --w: 15cqh;
  }
  .spot__pin {
    top: -0.875rem;
    font-size: 1.5rem;
  }
}

@keyframes pin {
  to {
    transform: translateY(-0.5rem);
  }
}
@keyframes refuse {
  20%,
  60% {
    translate: -5px 0;
  }
  40%,
  80% {
    translate: 5px 0;
  }
}
@keyframes hello {
  40% {
    transform: scale(1.25) rotate(-4deg);
  }
}
@keyframes waddle {
  50% {
    transform: translateY(-14%) rotate(5deg);
  }
}
@keyframes burst {
  from {
    opacity: 1;
    transform: rotate(var(--a)) translateY(0);
  }
  70% {
    opacity: 1;
  }
  to {
    opacity: 0;
    transform: rotate(var(--a)) translateY(-90px) rotate(240deg);
  }
}
@keyframes say {
  from {
    opacity: 0;
    transform: translateX(-0.5rem);
  }
}
:global(html.reduce-motion .island *) {
  animation: none !important;
  transition: none !important;
}
/* Thème sombre : les barres, les pancartes et la consigne s'assombrissent aussi. */
:global(html.dark .island .town),
:global(html.dark .island .spot__sign),
:global(html.dark .island .goal) {
  --ink: #e9e2d0;
  --paper: #1c1a26;
  color: #f4efe2;
}
:global(html.dark .island .town) {
  background: #262333;
}
:global(html.dark .island .town--on) {
  border-color: #ffd23f;
  background: #43370f;
  color: #ffe48a;
}
:global(html.dark .island .town > span:first-child) {
  color: #ff6b7d;
}
:global(html.dark .island .town--free > span:first-child) {
  color: #4ade80;
}
:global(html.dark .island .spot--locked .spot__sign) {
  background: #3a3844;
  color: #c9c5d6;
}
:global(html.dark .island .spot--next .spot__sign) {
  border-color: #ffd23f;
  background: #43370f;
  color: #ffe48a;
}
:global(html.dark .island .spot__note) {
  background: #1c1a26;
  color: #f4efe2;
}
:global(html.dark .island .goal--no) {
  background: #43202a;
}
:global(html.dark .island .goal__steps li) {
  border-top-color: #4a465a;
  color: #b9b4c6;
}
:global(html.dark .island .goal__steps li.done) {
  border-top-color: #22c55e;
  color: #4ade80;
}
:global(html.dark .island .goal__steps li.now) {
  border-top-color: #ff4d6a;
  color: #f4efe2;
}
</style>
