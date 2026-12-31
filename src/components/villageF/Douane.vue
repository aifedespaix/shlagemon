<script setup lang="ts">
import type { VfMissionId } from '~/data/villageF'
import type { AskId, Line, Mark, Traveller } from '~/utils/villageF/douane'
import { allShlagemons } from '~/data/shlagemons'
import { vfGuards } from '~/data/villageF'
import { createCustoms, MAX_ERRORS, SHIFT } from '~/utils/villageF/douane'

/**
 * La Douane : lire la carte d'identité, poser ses questions, comparer avec le
 * Dex, puis trancher. Les contacts admis retirent des gardes à l'infiltration,
 * les fachos admis en ajoutent.
 */
const props = defineProps<{ mission: VfMissionId }>()
const emit = defineEmits<{ (e: 'back'): void }>()

const k = 'components.villageF.Douane'
const { t, tm, rt } = useI18n()
const store = useVillageFStore()
const audio = useAudioStore()

const bases = new Map(allShlagemons.map(mon => [mon.id, mon]))
const customs = createCustoms(
  allShlagemons.map(mon => ({
    id: mon.id,
    name: t(mon.name),
    type: mon.types[0].id,
  })),
  key => (tm(`${k}.${key}`) as unknown[]).length,
)

/** Traduit une réplique ou un indice, avec ses morceaux eux-mêmes traduits. */
function say(line: Line): string {
  if (line.key.startsWith('type.'))
    return t(`data.shlagemons-type.${line.key.slice(5)}.name`)
  const params = Object.fromEntries(Object.entries(line.params ?? {})
    .map(([name, value]) => [
      name,
      typeof value === 'object'
        ? say(value)
        : value,
    ]))
  const key = `${k}.${line.key}`
  return line.i === undefined
    ? t(key, params)
    : rt((tm(key) as string[])[line.i], params)
}

const step = ref<'intro' | 'play' | 'end'>('intro')
const n = ref(0)
const errors = ref(0)
const score = ref(0)
const contacts = ref(0)
const spies = ref(0)
const traveller = shallowRef<Traveller>()
const seen = ref<AskId[]>([])
/** Ce qui s'affiche sous la carte : une réplique, ou la fiche du Dex. */
const talk = ref<AskId | 'hello' | 'dex'>('hello')
const verdict = ref<null | { refused: boolean, good: boolean, after: Line }>(null)

const fired = computed(() => errors.value >= MAX_ERRORS)
const over = computed(() => fired.value || n.value + 1 >= SHIFT)
const base = computed(() => bases.get(traveller.value!.mon.id)!)
const dexType = computed(() => base.value.types[0])
const cardType = computed(() => traveller.value!.type)

function askLabel(id: AskId) {
  return id === 'born'
    ? t(`${k}.askBorn`)
    : id === 'why'
      ? t(`${k}.askWhy`)
      : t(`${k}.q.${id}.q`)
}

/** Trois avis : le banal, le grossier, et l'ambigu où c'est au joueur de juger. */
function note(id: AskId): { tone: string, text: string } {
  const mood = traveller.value!.moods[id]
  if (!mood) {
    return {
      tone: 'seen',
      text: t(`${k}.noteCompare`),
    }
  }
  if (mood === 'ok') {
    return {
      tone: 'ok',
      text: t(`${k}.noteOk`),
    }
  }
  if (mood === 'facho') {
    return {
      tone: 'bad',
      text: t(`${k}.noteFacho`),
    }
  }
  return {
    tone: 'maybe',
    text: t(`${k}.noteAmbiguous`),
  }
}

const marked = (mark: Mark) => !!verdict.value && traveller.value!.marks.includes(mark)

function next() {
  traveller.value = customs.traveller(n.value)
  seen.value = []
  talk.value = 'hello'
  verdict.value = null
  audio.playSynthSfx('cardFlip')
}

function start() {
  n.value = errors.value = score.value = contacts.value = spies.value = 0
  step.value = 'play'
  next()
}

function ask(id: AskId) {
  if (!seen.value.includes(id))
    seen.value.push(id)
  talk.value = id
  audio.playSynthSfx('click')
}

function checkDex() {
  talk.value = talk.value === 'dex'
    ? (seen.value.at(-1) ?? 'hello')
    : 'dex'
  audio.playSynthSfx('cardFlip')
}

function judge(refused: boolean) {
  const p = traveller.value!
  if (verdict.value)
    return
  const good = refused === p.bad
  if (good)
    score.value++
  else
    errors.value++
  if (p.kind === 'milit' && !refused)
    contacts.value++
  if (p.bad && !refused)
    spies.value++
  const after = p.kind === 'milit'
    ? (refused ? 'militOut' : 'militIn')
    : p.bad
      ? (refused ? 'goodOut' : 'badIn')
      : refused ? 'badOut' : 'goodIn'
  verdict.value = {
    refused,
    good,
    after: customs.line(`after.${after}`),
  }
  talk.value = 'hello'
  audio.playSynthSfx(good ? 'capCatch' : 'capFail')
}

const feedback = computed(() => {
  const p = traveller.value!
  if (verdict.value!.good) {
    return t(`${k}.${p.bad
      ? 'rightBad'
      : p.kind === 'milit'
        ? 'rightMilit'
        : 'rightHonest'}`)
  }
  return t(`${k}.${p.bad ? 'wrongBad' : 'wrongHonest'}`)
})

const stars = computed(() => fired.value
  ? 0
  : MAX_ERRORS - errors.value)
const bonus = computed(() => contacts.value - spies.value)
const guardsAfter = computed(() => vfGuards(props.mission, store.customs[props.mission] ?? 0))

function proceed() {
  if (!over.value) {
    n.value++
    next()
    return
  }
  if (!fired.value)
    store.winCustoms(props.mission, bonus.value)
  step.value = 'end'
  audio.playSynthSfx(fired.value ? 'capFail' : 'lootRare')
}

// Tout tient sans défiler : si la fenêtre est trop basse, on réduit l'ensemble.
const frame = ref<HTMLElement>()
const sheet = ref<HTMLElement>()
const zoom = ref(1)
function fit() {
  const room = frame.value?.clientHeight
  const need = sheet.value?.offsetHeight
  if (room && need)
    zoom.value = Math.min(1, room / need)
}
useResizeObserver(frame, fit)
useResizeObserver(sheet, fit)

/** Le sceau : une étoile à `points` branches, parfois à l'envers. */
const star = computed(() => {
  const { flipped, points } = traveller.value!.seal
  return Array.from({ length: points * 2 }, (_, i) => {
    const a = -Math.PI / 2 + i * Math.PI / points + (flipped ? Math.PI : 0)
    const r = i % 2
      ? 4
      : 9.5
    return `${15 + Math.cos(a) * r},${15 + Math.sin(a) * r}`
  }).join(' ')
})
</script>

<template>
  <div ref="frame" class="douane">
    <div v-if="step !== 'play'" class="douane__screen">
      <template v-if="step === 'intro'">
        <span class="i-mdi:card-account-details-star-outline text-5xl" aria-hidden="true" />
        <p class="m-0 max-w-sm">
          {{ t(`${k}.intro`) }}
        </p>
        <p class="m-0 max-w-sm font-bold">
          {{ t(`${k}.stakes`) }}
        </p>
        <UiButton size="lg" native-type="button" data-test="vf-douane-start" @click="start">
          {{ t(`${k}.start`) }}
        </UiButton>
      </template>
      <template v-else>
        <b class="text-2xl">{{ t(`${k}.${fired ? 'lost' : 'won'}`) }}</b>
        <span class="douane__stars" :aria-label="t(`${k}.stars`, { n: stars })">{{ '★'.repeat(stars) }}{{ '☆'.repeat(3 - stars) }}</span>
        <p class="m-0">
          {{ t(`${k}.summary`, { score, total: SHIFT, contacts, spies }) }}
        </p>
        <p v-if="fired" class="m-0 opacity-70">
          {{ t(`${k}.fired`) }}
        </p>
        <p class="m-0 font-bold">
          {{ t(`${k}.guards`, { before: vfGuards(mission), after: guardsAfter }) }}
        </p>
        <p class="m-0 text-sm opacity-70">
          {{ t(`${k}.kept`) }}
        </p>
        <div class="flex flex-wrap justify-center gap-2">
          <UiButton size="lg" variant="outline" native-type="button" @click="start">
            {{ t(`${k}.restart`) }}
          </UiButton>
          <UiButton size="lg" native-type="button" data-test="vf-douane-back" @click="emit('back')">
            {{ t(`${k}.back`) }}
          </UiButton>
        </div>
      </template>
    </div>

    <div v-else-if="traveller" ref="sheet" class="douane__sheet" :style="{ zoom }">
      <header class="douane__head">
        <span class="min-w-0 flex-1 truncate">{{ t(`${k}.traveller`, { n: n + 1, total: SHIFT, score }) }}</span>
        <UiButton variant="ghost" tone="neutral" size="sm" native-type="button" :aria-label="t(`${k}.restart`)" @click="start">
          <span class="i-carbon:restart" aria-hidden="true" />
        </UiButton>
        <span class="douane__lives" role="img" :aria-label="t(`${k}.lives`, { n: MAX_ERRORS - errors })">
          <i v-for="i in MAX_ERRORS" :key="i" :class="{ off: i > MAX_ERRORS - errors }" />
        </span>
      </header>

      <div class="card">
        <div class="card__band">
          <span :class="{ mark: marked('head') }">{{ traveller.head }}</span>
          <svg viewBox="0 0 30 30" :aria-label="t(`${k}.seal`)" :class="{ mark: marked('seal') }">
            <circle cx="15" cy="15" r="13" fill="none" stroke="#fff" stroke-width="2" />
            <polygon :points="star" fill="#fff" />
          </svg>
        </div>
        <div class="card__main">
          <div class="card__photo">
            <div class="card__shot" :class="{ mark: marked('photo') }">
              <img
                :src="`/shlagemons/${traveller.mon.id}/${traveller.mon.id}.webp`"
                :alt="t(`${k}.photo`, { name: traveller.mon.name })"
                :style="{ transform: traveller.mirror ? 'scaleX(-1)' : '', filter: traveller.hue ? `hue-rotate(${traveller.hue}deg)` : '' }"
              >
            </div>
            <svg class="sig" viewBox="0 0 100 28" :aria-label="t(`${k}.signature`)" :class="{ mark: marked('sig') }">
              <path :d="traveller.signature" />
            </svg>
          </div>
          <dl>
            <div class="wide">
              <dt>{{ t(`${k}.name`) }}</dt>
              <dd>{{ traveller.mon.name }}</dd>
            </div>
            <div :class="{ mark: marked('type') }">
              <dt>{{ t(`${k}.type`) }}</dt>
              <dd>{{ t(`data.shlagemons-type.${cardType}.name`) }}</dd>
            </div>
            <div :class="{ mark: marked('level') }">
              <dt>{{ t(`${k}.level`) }}</dt>
              <dd>{{ traveller.level }}</dd>
            </div>
            <div class="wide" :class="{ mark: marked('born') }">
              <dt>{{ t(`${k}.born`) }}</dt>
              <dd>{{ traveller.born }}</dd>
            </div>
            <div class="wide" :class="{ mark: marked('exp') }">
              <dt>{{ t(`${k}.expires`) }}</dt>
              <dd>{{ traveller.expires }}</dd>
            </div>
            <div class="wide">
              <dt>{{ t(`${k}.motive`) }}</dt>
              <dd>{{ say(traveller.motive) }}</dd>
            </div>
            <div class="wide sign">
              <dt>{{ t(`${k}.sign`) }}</dt>
              <dd>{{ say(traveller.sign) }}</dd>
            </div>
          </dl>
        </div>
        <div class="card__mrz" :class="{ mark: marked('mrz') }">
          ID&lt;SHLAG&lt;&lt;{{ traveller.mrz }}{{ '<'.repeat(30) }}
        </div>
        <div v-if="verdict" class="card__stamp" :class="verdict.refused ? 'card__stamp--no' : 'card__stamp--yes'">
          {{ t(`${k}.${verdict.refused ? 'refused' : 'admitted'}`) }}
        </div>
      </div>

      <div class="side">
        <div v-if="talk === 'dex'" class="dex">
          <img :src="`/shlagemons/${traveller.mon.id}/${traveller.mon.id}.webp`" :alt="t(`${k}.photo`, { name: traveller.mon.name })">
          <div class="min-w-0 flex-1">
            <b>{{ t(`${k}.dexTitle`, { name: traveller.mon.name }) }}</b>
            <div>{{ t(`${k}.dexType`, { type: t(dexType.name) }) }}</div>
            <div>{{ t(`${k}.dexLevel`, { n: traveller.dexLevel }) }}</div>
          </div>
          <svg class="sig" viewBox="0 0 100 28" :aria-label="t(`${k}.signature`)">
            <path :d="traveller.dexSignature" />
          </svg>
        </div>
        <div v-else class="bubble" aria-live="polite">
          <template v-if="verdict">
            <small>{{ feedback }}</small>
            <b>« {{ say(verdict.after) }} »</b>
          </template>
          <template v-else>
            <small>{{ talk === 'hello' ? traveller.mon.name : askLabel(talk) }}</small>
            « {{ say(talk === 'hello' ? traveller.hello : traveller.answers[talk]!) }} »
          </template>
        </div>

        <template v-if="!verdict">
          <UiButton variant="outline" block native-type="button" class="min-h-10" :aria-pressed="talk === 'dex'" data-test="vf-douane-dex" @click="checkDex">
            <span class="i-mdi:book-open-variant" aria-hidden="true" />
            {{ t(`${k}.dex`) }}
          </UiButton>
          <div class="asks">
            <button v-for="id in traveller.asks" :key="id" type="button" :class="seen.includes(id) ? note(id).tone : ''" @click="ask(id)">
              {{ askLabel(id) }}
              <small v-if="seen.includes(id)">{{ note(id).text }}</small>
            </button>
          </div>
          <div class="verdict">
            <button type="button" class="verdict__no" data-test="vf-douane-no" @click="judge(true)">
              {{ t(`${k}.refuse`) }}
            </button>
            <button type="button" class="verdict__yes" data-test="vf-douane-yes" @click="judge(false)">
              {{ t(`${k}.admit`) }}
            </button>
          </div>
        </template>
        <template v-else>
          <ul class="why">
            <li v-for="(tell, i) in (traveller.tells.length ? traveller.tells : [{ key: 'tell.none' }]).slice(0, 3)" :key="i">
              {{ say(tell) }}
            </li>
          </ul>
          <UiButton size="lg" block native-type="button" data-test="vf-douane-next" @click="proceed">
            {{ t(`${k}.${over ? 'last' : 'next'}`) }}
          </UiButton>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.douane {
  container-type: size;
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
.douane__screen {
  display: flex;
  height: 100%;
  flex-direction: column;
  align-items: center;
  justify-content: safe center;
  gap: 0.625rem;
  padding: 0.5rem 1rem;
  text-align: center;
}
.douane__stars {
  color: #d97706;
  font-size: 2.25rem;
  letter-spacing: 0.25rem;
}
.douane__sheet {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  width: 100%;
  max-width: 24rem;
  margin: 0 auto;
}
.side {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}
.douane__head {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.75rem;
}
.douane__lives {
  display: flex;
  gap: 0.25rem;
}
.douane__lives i {
  width: 0.75rem;
  height: 0.75rem;
  border-radius: 9999px;
  background: #e11d48;
}
.douane__lives i.off {
  background: rgb(128 128 150 / 0.35);
}

/* La carte reste une carte : claire dans les deux thèmes. */
.card {
  position: relative;
  overflow: hidden;
  border: 1px solid rgb(29 78 216 / 0.35);
  border-radius: 0.875rem;
  background: #eef2ff;
  color: #101a33;
}
.card__band {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.25rem 0.75rem;
  background: #1d4ed8;
  color: #fff;
  font-size: 0.8125rem;
  font-weight: 800;
}
.card__band svg {
  width: 1.75rem;
  height: 1.75rem;
}
.card__main {
  display: flex;
  gap: 0.625rem;
  padding: 0.5rem 0.625rem 0.25rem;
}
.card__photo {
  width: 6.5rem;
  flex: none;
}
.card__shot {
  display: grid;
  place-items: center;
  height: 6rem;
  border-radius: 0.5rem;
  background: #c7d2fe;
}
.card__shot img {
  max-width: 6rem;
  max-height: 6rem;
  object-fit: contain;
}
.sig {
  display: block;
  width: 100%;
  height: 2.25rem;
  overflow: visible;
  fill: none;
  stroke: #101a33;
  stroke-width: 1.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}
dl {
  display: grid;
  flex: 1;
  grid-template-columns: 1fr 1fr;
  align-content: start;
  gap: 0.125rem 0.5rem;
  min-width: 0;
  margin: 0;
}
dl div {
  min-width: 0;
}
.wide {
  grid-column: 1 / -1;
}
dt {
  color: #1d4ed8;
  font-size: 0.5625rem;
  font-weight: 800;
  text-transform: uppercase;
}
dd {
  margin: 0;
  overflow-wrap: anywhere;
  font-size: 0.8125rem;
  font-weight: 700;
  line-height: 1.2;
}
.sign dd {
  font-size: 0.75rem;
  font-weight: 600;
}
.card__mrz {
  overflow: hidden;
  padding: 0.125rem 0.625rem;
  background: #fff;
  font:
    0.6875rem ui-monospace,
    monospace;
  white-space: nowrap;
}
.card__stamp {
  position: absolute;
  top: 50%;
  left: 50%;
  padding: 0.375rem 1rem;
  border: 5px solid;
  border-radius: 0.625rem;
  background: rgb(255 255 255 / 0.9);
  font-size: 1.875rem;
  font-weight: 900;
  white-space: nowrap;
  transform: translate(-50%, -50%) rotate(-12deg);
  animation: stamp 0.25s cubic-bezier(0.3, 1.6, 0.5, 1);
}
.card__stamp--no {
  color: #b91c1c;
}
.card__stamp--yes {
  color: #15803d;
}
@keyframes stamp {
  from {
    opacity: 0;
    transform: translate(-50%, -50%) rotate(-12deg) scale(2.6);
  }
}
.mark {
  border-radius: 0.375rem;
  outline: 3px solid #dc2626;
  outline-offset: 1px;
}

.bubble,
.dex {
  min-height: 4.25rem;
  padding: 0.375rem 0.625rem;
  border: 2px solid rgb(128 128 150 / 0.35);
  border-radius: 0.875rem;
  font-size: 0.875rem;
  line-height: 1.3;
}
.bubble small {
  display: block;
  font-size: 0.6875rem;
  font-weight: 700;
  opacity: 0.65;
}
.dex {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border-color: #0284c7;
  font-size: 0.75rem;
}
.dex img {
  width: 3.5rem;
  height: 3.5rem;
  object-fit: contain;
}
.dex .sig {
  width: 6.5rem;
  flex: none;
  stroke: currentcolor;
}
.asks {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.375rem;
}
.asks button {
  min-height: 3rem;
  padding: 0.25rem 0.375rem;
  border: 2px solid rgb(128 128 150 / 0.35);
  border-radius: 0.75rem;
  background: rgb(128 128 150 / 0.1);
  color: inherit;
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.15;
  cursor: pointer;
}
.asks small {
  display: block;
  font-size: 0.6875rem;
  font-weight: 600;
  opacity: 0.8;
}
.asks button.ok {
  border-color: #16a34a;
}
.asks button.bad {
  border-color: #e11d48;
}
.asks button.maybe {
  border-color: #d97706;
}
.asks button.seen {
  border-color: #0284c7;
}
.verdict {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.625rem;
}
.verdict button {
  min-height: 3rem;
  border: 0;
  border-radius: 0.75rem;
  color: #fff;
  font-weight: 800;
  cursor: pointer;
}
.verdict__no {
  background: #b91c1c;
}
.verdict__yes {
  background: #15803d;
}
.why {
  margin: 0;
  padding: 0.5rem 0.625rem 0.5rem 1.75rem;
  border-radius: 0.875rem;
  background: rgb(128 128 150 / 0.12);
  font-size: 0.75rem;
  line-height: 1.35;
}

/* large et peu haut (PC, mobile couché) : la carte à gauche, l'interrogatoire à droite */
@container (min-width: 31rem) {
  .douane__sheet {
    display: grid;
    grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
    align-items: start;
    column-gap: 0.75rem;
    max-width: 48rem;
    padding: 0 0.25rem;
  }
  .douane__head {
    grid-column: 1 / -1;
  }
}
:global(html.reduce-motion .card__stamp) {
  animation: none !important;
}
</style>
