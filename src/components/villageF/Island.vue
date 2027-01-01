<script setup lang="ts">
import type { VfMissionId } from '~/data/villageF'
import { VF_CAPTURES_NEEDED, VF_MISSIONS, VF_TAGS_MAX, VF_WINS_NEEDED, vfGuards, vfWildZone } from '~/data/villageF'
import { zonesData } from '~/data/zones'

/**
 * Le Village F vu d'en haut : cinq lieux où aller, le village à libérer en haut,
 * et en bas une seule chose à faire ensuite, dite par Ondejeune.
 */
const emit = defineEmits<{
  open: [view: { name: 'radio' | 'raid' | 'douane' | 'tags', mission: VfMissionId } | { name: 'room' }]
}>()
const target = defineModel<VfMissionId>('target', { required: true })

const k = 'components.villageF.Island'
const vf = useVillageFStore()
const quests = useQuests()
const { t } = useI18n()

type PlaceId = 'radio' | 'douane' | 'wall' | 'room' | 'boat'

const towns = computed(() => VF_MISSIONS.map(({ id, village }) => ({
  id,
  name: t(zonesData.find(z => z.id === village)!.name),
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

/** Refus d'un lieu : Ondejeune le dit à la place de l'objectif, quelques secondes. */
const refusal = ref('')
const { start: forget, stop: keep } = useTimeoutFn(() => (refusal.value = ''), 3500, { immediate: false })
function refuse(text: string) {
  keep()
  refusal.value = text
  forget()
}
watch(target, () => (refusal.value = ''))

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
      note: m.guardsNow === m.guards
        ? t(`${k}.guards`, { n: m.guards })
        : t(`${k}.guardsChange`, { before: m.guards, after: m.guardsNow }),
    },
    {
      id: 'wall',
      locked: prep,
      done: m.tags >= VF_TAGS_MAX,
      note: t(`${k}.tags`, {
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
  ] as { id: PlaceId, locked: boolean, done: boolean, note: string }[]).map(p => ({
    ...p,
    next: (step.value === 'radio' && p.id === 'radio') || (step.value === 'boat' && p.id === 'boat'),
  }))
})

function visit(id: PlaceId, locked: boolean) {
  const m = mission.value
  if (locked) {
    if (!m.heard) {
      refuse(t(`${k}.refuse.radio`))
    }
    else if (id === 'boat') {
      refuse(t(`${k}.refuse.boat`, {
        wins: m.wins,
        winsMax: VF_WINS_NEEDED,
        caps: m.captures,
        capsMax: VF_CAPTURES_NEEDED,
        zone: zoneName.value,
      }))
    }
    else {
      refuse(t(`${k}.refuse.freed`))
    }
    return
  }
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
  if (step.value === 'ground')
    quests.go({ kind: 'zone', zone: m.zone })
  else if (step.value === 'next')
    target.value = towns.value.find(town => !town.stars)!.id
  else if (step.value === 'radio')
    emit('open', { name: 'radio', mission: m.id })
  else
    emit('open', { name: 'raid', mission: m.id })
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
        :data-test="`vf-town-${town.id}`"
        @click="target = town.id"
      >
        <span :class="town.stars ? 'i-mdi:check-circle' : 'i-mdi:flag'" aria-hidden="true" />
        <span class="min-w-0 truncate">{{ town.name }}</span>
      </button>
    </div>

    <div class="land">
      <div class="map">
        <svg class="map__ground" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path class="map__shore" d="M8 6Q30-1 52 5T90 8q9 14 5 36t1 40q-6 17-30 13T30 96q-24 2-25-18T6 44Q1 18 8 6z" />
          <path class="map__grass" d="M11 10Q30 4 52 9t35 3q7 12 3 32t1 37q-5 12-26 9t-35 1q-19 1-20-15T10 44Q6 20 11 10z" />
          <path class="map__path map__path--tall" d="M26 20Q74 12 74 30T26 52Q70 50 74 60T48 82" />
          <path class="map__path map__path--wide" d="M14 42Q24 78 32 66T50 38Q62 30 69 66T86 44" />
        </svg>
        <button
          v-for="p in places"
          :key="p.id"
          type="button"
          class="spot"
          :class="[`spot--${p.id}`, { 'spot--locked': p.locked, 'spot--next': p.next }]"
          :aria-disabled="p.locked"
          :data-test="`vf-place-${p.id}`"
          @click="visit(p.id, p.locked)"
        >
          <span v-if="p.next" class="spot__pin i-mdi:map-marker" aria-hidden="true" />
          <VillageFPlace :kind="p.id" />
          <span class="spot__sign">
            <span v-if="p.locked" class="i-mdi:lock" aria-hidden="true" />
            <span v-else-if="p.done" class="i-mdi:check-bold" aria-hidden="true" />
            {{ t(`${k}.place.${p.id}`) }}
          </span>
          <span v-if="p.note" class="spot__note">{{ p.note }}</span>
        </button>
      </div>
    </div>

    <div class="goal">
      <img class="goal__face" src="/characters/ondejeune/ondejeune-w512.webp" alt="" aria-hidden="true">
      <div class="goal__body" aria-live="polite">
        <p class="goal__line">
          {{ refusal || t(`${k}.line.${step}`, { zone: zoneName, wins: mission.wins, winsMax: VF_WINS_NEEDED, caps: mission.captures, capsMax: VF_CAPTURES_NEEDED }) }}
        </p>
        <ol class="goal__steps" :aria-label="t(`${k}.progress`, { n: Math.min(stepIndex + 1, STEPS.length), max: STEPS.length })">
          <li v-for="(s, i) in STEPS" :key="s" :class="{ done: i < stepIndex, now: i === stepIndex }">
            {{ t(`${k}.step.${s}`) }}
          </li>
        </ol>
      </div>
      <UiButton v-if="step !== 'done'" class="goal__go" :tone="step === 'boat' ? 'boss' : 'brand'" native-type="button" data-test="vf-go" @click="act">
        {{ t(`${k}.go.${step}`) }}
      </UiButton>
    </div>
  </div>
</template>

<style scoped>
.island {
  --sea: #6fb7d6;
  --sand: #f0d99a;
  --grass: #93c465;
  --track: #f5e6bd;
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  min-height: 0;
  flex: 1;
  width: 100%;
  max-width: 64rem;
  margin: 0 auto;
  padding: 0 0.25rem 0.25rem;
}
:global(html.dark .island) {
  --sea: #14304a;
  --sand: #7d6a45;
  --grass: #33563a;
  --track: #8f8260;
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
  min-height: 2.5rem;
  padding: 0 0.5rem;
  border: 0;
  border-bottom: 4px solid transparent;
  background: rgb(127 127 127 / 0.12);
  border-radius: 0.5rem;
  font-size: 0.8125rem;
  font-weight: 700;
  color: inherit;
  cursor: pointer;
}
.town > span:first-child {
  flex: none;
  color: #e11d48;
}
.town--free > span:first-child {
  color: #16a34a;
}
.town--on {
  border-bottom-color: #e11d48;
  background: rgb(225 29 72 / 0.14);
}
.town--on.town--free {
  border-bottom-color: #16a34a;
  background: rgb(22 163 74 / 0.14);
}
.land {
  container-type: size;
  position: relative;
  min-height: 0;
  flex: 1;
  overflow: hidden;
  border-radius: 0.75rem;
  background: var(--sea);
}
.map,
.map__ground {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.map__shore {
  fill: var(--sand);
}
.map__grass {
  fill: var(--grass);
}
.map__path {
  fill: none;
  stroke: var(--track);
  stroke-width: 7;
  stroke-linecap: round;
  stroke-dasharray: 2 12;
  vector-effect: non-scaling-stroke;
}
.map__path--wide {
  display: none;
}
.spot {
  --w: min(38cqw, 27cqh, 11rem);
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: var(--w);
  left: var(--x);
  top: var(--y);
  transform: translate(-50%, -55%);
  border: 0;
  background: none;
  padding: 0;
  color: #15131c;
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
  --x: 26%;
  --y: 20%;
}
.spot--wall {
  --x: 74%;
  --y: 29%;
}
.spot--douane {
  --x: 26%;
  --y: 52%;
}
.spot--room {
  --x: 74%;
  --y: 60%;
}
.spot--boat {
  --x: 48%;
  --y: 83%;
}
@container (min-aspect-ratio: 1/1) {
  .map__path--tall {
    display: none;
  }
  .map__path--wide {
    display: block;
  }
  .spot {
    --w: min(18cqw, 36cqh, 11rem);
  }
  .spot--radio {
    --x: 14%;
    --y: 40%;
  }
  .spot--douane {
    --x: 32%;
    --y: 70%;
  }
  .spot--wall {
    --x: 50%;
    --y: 34%;
  }
  .spot--room {
    --x: 68%;
    --y: 68%;
  }
  .spot--boat {
    --x: 85%;
    --y: 42%;
  }
}
.spot--locked :deep(.place-art) {
  filter: grayscale(1);
  opacity: 0.55;
}
.spot__sign {
  display: flex;
  align-items: center;
  gap: 0.25rem;
  margin-top: -0.25rem;
  padding: 0.125rem 0.5rem;
  border: 2px solid #15131c;
  border-radius: 0.375rem;
  background: #fbf9f4;
  font-size: 0.75rem;
  font-weight: 800;
  line-height: 1.2;
  white-space: nowrap;
}
.spot--next .spot__sign {
  background: #ffd23f;
}
.spot__note {
  margin-top: 0.125rem;
  padding: 0 0.375rem;
  border-radius: 0.25rem;
  background: rgb(21 19 28 / 0.78);
  color: #fbf9f4;
  font-size: 0.6875rem;
  line-height: 1.35;
  white-space: nowrap;
}
.spot__pin {
  position: absolute;
  top: -1.4rem;
  font-size: 2rem;
  color: #e11d48;
  filter: drop-shadow(0 2px 0 #fbf9f4);
  animation: pin 0.9s ease-in-out infinite alternate;
}
@keyframes pin {
  to {
    transform: translateY(-0.4rem);
  }
}
:global(html.reduce-motion .spot__pin) {
  animation: none;
}
.goal {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem;
  border-radius: 0.75rem;
  background: rgb(127 127 127 / 0.12);
}
.goal__face {
  width: 3.25rem;
  height: 3.25rem;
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
  font-size: 0.875rem;
  line-height: 1.25;
}
.goal__steps {
  display: flex;
  gap: 0.25rem;
  margin: 0.375rem 0 0;
  padding: 0;
  list-style: none;
}
.goal__steps li {
  flex: 1;
  padding-top: 0.125rem;
  border-top: 4px solid rgb(127 127 127 / 0.3);
  font-size: 0.6875rem;
  opacity: 0.7;
}
.goal__steps li.done {
  border-top-color: #16a34a;
}
.goal__steps li.now {
  border-top-color: #e11d48;
  font-weight: 800;
  opacity: 1;
}
/* Petit écran : l'action passe sous le texte, sur toute la largeur. */
@media (max-width: 30rem) {
  .goal {
    grid-template-columns: auto minmax(0, 1fr);
  }
  .goal__go {
    grid-column: 1 / -1;
    width: 100%;
  }
}
@media (max-height: 36rem) {
  .goal {
    padding: 0.25rem;
  }
  .goal__face,
  .goal__steps {
    display: none;
  }
  .goal {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .goal__go {
    grid-column: auto;
    width: auto;
  }
}
</style>
