<script setup lang="ts">
import type { VfMissionId } from '~/data/villageF'
import type { AskId, Line, Traveller } from '~/utils/villageF/douane'
import { allShlagemons } from '~/data/shlagemons'
import { vfGuards } from '~/data/villageF'
import { createCustoms, MAX_ERRORS, SHIFT } from '~/utils/villageF/douane'
import '../finale/finale.css'

/**
 * La Douane : lire la carte d'identité, poser ses questions, comparer avec le
 * Dex, puis trancher. Les contacts admis retirent des gardes à l'infiltration,
 * les fachos admis en ajoutent. Tout se passe dans une seule scène : le
 * voyageur au guichet, sa carte à côté de lui, et sa réponse au-dessus.
 */
const props = defineProps<{ mission: VfMissionId }>()
const emit = defineEmits<{ (e: 'back'): void }>()

const k = 'components.villageF.Douane'
const { t, tm, rt } = useI18n()
const store = useVillageFStore()
const audio = useAudioStore()
const ui = useUIStore()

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
const dexType = computed(() => t(bases.get(traveller.value!.mon.id)!.types[0].name))

/* ---- La musique : le tango du guichet, puis les soupçons à la dernière chance. ---- */
const TRACKS = ['games/douane-guichet', 'games/douane-soupcon']
const music = computed(() => TRACKS[errors.value >= MAX_ERRORS - 1
  ? 1
  : 0])
watch(music, track => (ui.placeMusic = track), { immediate: true })
onBeforeUnmount(() => {
  if (TRACKS.includes(ui.placeMusic!))
    ui.placeMusic = null
})

/** Fenêtre basse : le bouton du Dex n'a plus que son icône, donc une infobulle. */
/** Petit écran : la carte s'agrandit au toucher, sur toute la scène. */
const big = ref(false)

/* ---- Le voyageur répond : il réagit d'abord, puis parle mot à mot. ---- */
const reduced = useReducedMotion()
const WORD_GAP = 0.05
type Act = 'lean' | 'shrug' | 'side' | 'pocket' | 'sing'
const IDLE_ACTS = [
  'lean',
  'shrug',
  'side',
] as const
/** La réaction suit la question posée, jamais la réponse : elle ne trahit rien. */
const act = ref<Act>('lean')
const sweats = ref(false)
/** Relance les animations à chaque réplique, même deux fois la même. */
const turn = ref(0)
const line = ref('')
const lineSeconds = computed(() => line.value.split(' ').length * WORD_GAP + 0.3)

const pending: ReturnType<typeof setTimeout>[] = []
function hush() {
  pending.splice(0).forEach(clearTimeout)
}
function later(ms: number, run: () => void) {
  if (reduced.value)
    return run()
  pending.push(setTimeout(run, ms))
}
onBeforeUnmount(hush)
// Carte ou dialogue par-dessus : le voyageur se tait.
watch(inject('vf-paused', ref(false)), hold => hold && hush())

function speak(text: string, delay: number) {
  hush()
  turn.value++
  line.value = ''
  later(delay, () => {
    line.value = text
    audio.playSynthSfx('vfTalk')
  })
}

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

function next() {
  traveller.value = customs.traveller(n.value)
  seen.value = []
  talk.value = 'hello'
  verdict.value = null
  big.value = false
  sweats.value = false
  act.value = 'lean'
  audio.playSynthSfx('vfWalkUp')
  // Il marche jusqu'au guichet, tend sa carte, puis salue.
  speak(say(traveller.value.hello), 750)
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
  big.value = false
  act.value = id === 'pocket' || id === 'sing'
    ? id
    : IDLE_ACTS[seen.value.indexOf(id) % IDLE_ACTS.length]
  sweats.value = Math.random() < 0.35
  audio.playSynthSfx('vfTap')
  speak(say(traveller.value!.answers[id]!), 320)
}

function checkDex() {
  hush()
  talk.value = talk.value === 'dex'
    ? (seen.value.at(-1) ?? 'hello')
    : 'dex'
  big.value = false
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
  big.value = false
  // Tampon, verdict, barrière, puis départ : un temps après l'autre.
  speak(say(verdict.value.after), 220)
  audio.playSynthSfx(refused ? 'vfStampNo' : 'vfStampYes')
  audio.playSynthSfx(good ? 'vfRight' : 'vfWrong')
  if (p.kind === 'milit' && !refused)
    audio.playSynthSfx('vfContact')
  if (!refused)
    later(300, () => audio.playSynthSfx('vfBarrier'))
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

/** Ce que la décision rapporte ou coûte, écrit sous le grand verdict. */
const outcome = computed(() => {
  if (!verdict.value!.good) {
    return t(`${k}.${fired.value
      ? 'outFired'
      : errors.value === MAX_ERRORS - 1
        ? 'outLast'
        : 'outChance'}`)
  }
  return traveller.value!.kind === 'milit' && !verdict.value!.refused
    ? t(`${k}.outContact`)
    : ''
})

function zoom() {
  big.value = !big.value
  audio.playSynthSfx('vfZoom')
}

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
  hush()
  step.value = 'end'
  audio.playSynthSfx(fired.value
    ? 'vfFired'
    : errors.value ? 'vfShiftEnd' : 'vfPerfect')
}

/** La file d'attente de l'accueil : trois silhouettes au hasard. */
const queue = Array.from({ length: 3 }, () => allShlagemons[Math.floor(Math.random() * allShlagemons.length)].id)
const sprite = (id: string) => `/shlagemons/${id}/${id}.webp`
</script>

<template>
  <div class="douane">
    <!-- Accueil et fin : le même poste, une pancarte par-dessus. -->
    <section v-if="step !== 'play'" class="scene scene--cover">
      <VillageFBorder>
        <div v-if="step === 'intro'" class="line" aria-hidden="true">
          <img v-for="(id, i) in queue" :key="i" :src="sprite(id)" alt="" :style="{ '--i': i }">
        </div>
      </VillageFBorder>
      <div v-if="step === 'end'" class="shutter" aria-hidden="true" />
      <div class="notice" :class="{ 'notice--end': step === 'end' }">
        <template v-if="step === 'intro'">
          <b class="notice__title">{{ t(`${k}.post`) }}</b>
          <p>{{ t(`${k}.intro`) }}</p>
          <p class="notice__stakes">
            {{ t(`${k}.stakes`) }}
          </p>
          <UiButton size="lg" block variant="plain" native-type="button" data-test="vf-douane-start" @click="start">
            {{ t(`${k}.start`) }}
          </UiButton>
        </template>
        <template v-else>
          <b class="notice__title" :class="fired ? 'notice__title--no' : 'notice__title--yes'">{{ t(`${k}.${fired ? 'lost' : 'won'}`) }}</b>
          <span class="notice__stars" role="img" :aria-label="t(`${k}.stars`, { n: stars })">{{ '★'.repeat(stars) }}{{ '☆'.repeat(3 - stars) }}</span>
          <p>{{ t(`${k}.summary`, { score, total: SHIFT, contacts, spies }) }}</p>
          <p class="notice__stakes">
            {{ t(`${k}.guards`, { before: vfGuards(mission), after: guardsAfter }) }}
          </p>
          <p class="notice__small">
            {{ t(`${k}.${fired ? 'fired' : 'kept'}`) }}
          </p>
          <div class="notice__actions">
            <!-- Comme ailleurs au village : réussi, on rentre ; viré, on retente. -->
            <UiButton :variant="fired ? 'outline' : 'plain'" native-type="button" class="min-h-11" :class="{ notice__again: fired }" data-test="vf-douane-back" @click="emit('back')">
              <span class="i-carbon:arrow-left" aria-hidden="true" />
              {{ t('components.layout.VillageExit.label') }}
            </UiButton>
            <UiButton :variant="fired ? 'plain' : 'outline'" native-type="button" class="min-h-11" :class="{ notice__again: !fired }" @click="start">
              {{ t(`${k}.restart`) }}
            </UiButton>
          </div>
        </template>
      </div>
    </section>

    <template v-else-if="traveller">
      <section class="scene" :class="{ 'scene--dex': talk === 'dex', 'scene--big': big, 'scene--hit': verdict }">
        <VillageFBorder :state="verdict ? (verdict.refused ? 'no' : 'yes') : undefined">
          <div :key="n" class="mon" :class="verdict && (verdict.refused ? 'mon--out' : 'mon--in')">
            <div :key="turn" class="mon__act" :class="[!verdict && talk !== 'hello' && talk !== 'dex' && `mon__act--${act}`]">
              <img
                :key="line"
                class="mon__img"
                :class="{ 'mon__img--talk': line && talk !== 'dex' }"
                :style="{ '--hops': Math.max(2, Math.round(lineSeconds / 0.24)) }"
                :src="sprite(traveller.mon.id)"
                :alt="traveller.mon.name"
              >
              <svg v-if="sweats && !verdict" class="sweat" viewBox="0 0 20 26" aria-hidden="true">
                <path d="M10 2q8 11 8 16a8 7 0 0 1-16 0q0-5 8-16z" fill="#9bdcff" stroke="#15131c" stroke-width="2.5" />
              </svg>
            </div>
            <!-- Il chante faux, ou il vide ses poches. -->
            <svg v-if="talk === 'sing' && line && !verdict" class="notes" viewBox="0 0 100 60" aria-hidden="true">
              <path v-for="i in 3" :key="i" class="note" :style="{ '--i': i }" d="M0 22a5 4 0 1 0 8-3V4l12-3v13a5 4 0 1 0 3 3V-4L5 1v18z" :transform="`translate(${i * 24 - 14} 24)`" fill="#15131c" />
            </svg>
            <svg v-if="talk === 'pocket' && line && !verdict" class="stuff" viewBox="0 0 100 40" aria-hidden="true">
              <g stroke="#15131c" stroke-width="2.5" stroke-linejoin="round">
                <path class="drop" style="--i: 0" d="M8 22h20v12H8z" fill="#ffd23f" />
                <circle class="drop" style="--i: 1" cx="44" cy="29" r="7" fill="#c8d3da" />
                <path class="drop" style="--i: 2" d="M58 12h9v12l9 5v6H58z" fill="#fbf9f4" />
                <path class="drop" style="--i: 3" d="M84 20l10 14H80z" fill="#e1122f" />
              </g>
            </svg>
          </div>
        </VillageFBorder>

        <header class="gantry">
          <b class="gantry__sign">{{ t(`${k}.post`) }}</b>
          <span class="gantry__count" :aria-label="t(`${k}.traveller`, { n: n + 1, total: SHIFT, score })">{{ n + 1 }}/{{ SHIFT }}</span>
          <span class="gantry__lives" role="img" :aria-label="t(`${k}.lives`, { n: MAX_ERRORS - errors })">
            <i
              v-for="i in MAX_ERRORS"
              :key="i"
              :class="{ off: i > MAX_ERRORS - errors, lost: verdict && !verdict.good && i === MAX_ERRORS - errors + 1 }"
            />
          </span>
        </header>
        <button v-tooltip="t(`${k}.restart`)" type="button" class="tool tool--restart" :aria-label="t(`${k}.restart`)" @click="start">
          <span class="i-carbon:restart" aria-hidden="true" />
        </button>

        <!-- Juste ou raté : une forme, un signe et un mot, pas seulement une couleur. -->
        <template v-if="verdict">
          <div :key="`frame-${n}`" class="frame" :class="verdict.good ? 'frame--good' : 'frame--wrong'" aria-hidden="true" />
          <div :key="`result-${n}`" class="result" :class="verdict.good ? 'result--good' : 'result--wrong'" role="status" data-test="vf-douane-result">
            <span class="result__sign" aria-hidden="true">
              <span :class="verdict.good ? 'i-carbon:checkmark' : 'i-carbon:close'" />
            </span>
            <b class="result__title">{{ t(`${k}.${verdict.good ? 'good' : 'wrong'}`) }}</b>
            <span v-if="outcome" class="result__out">{{ outcome }}</span>
          </div>
        </template>

        <div class="desk" aria-hidden="true" />
        <button v-if="!verdict" type="button" class="tool tool--dex" :aria-pressed="talk === 'dex'" data-test="vf-douane-dex" @click="checkDex">
          <span class="i-mdi:book-open-variant" aria-hidden="true" />
          <span class="tool__label">{{ t(`${k}.${talk === 'dex' ? 'dexClose' : 'dex'}`) }}</span>
        </button>

        <div :key="`${n}-${turn}`" class="bubble" aria-live="polite">
          <small :class="verdict && (verdict.good ? 'good' : 'wrong')">{{ verdict ? feedback : talk === 'hello' || talk === 'dex' ? traveller.mon.name : askLabel(talk) }}</small>
          <p>
            <AnomalyWords v-if="line" :text="`« ${line} »`" :gap="WORD_GAP" />
            <template v-else>
              …
            </template>
          </p>
        </div>

        <div :key="`card-${n}`" class="slot slot--card">
          <VillageFCard :traveller="traveller" :say="say" :verdict="verdict" />
          <button type="button" class="slot__zoom" :aria-pressed="big" :aria-label="t(`${k}.${big ? 'zoomOut' : 'zoom'}`)" @click="zoom">
            <span :class="big ? 'i-carbon:close' : 'i-carbon:zoom-in'" aria-hidden="true" />
          </button>
        </div>
        <button v-if="talk === 'dex'" type="button" class="slot slot--dex" :aria-label="t(`${k}.dexClose`)" @click="checkDex">
          <VillageFCard :traveller="traveller" :say="say" :dex-type="dexType" />
        </button>
      </section>

      <div class="side">
        <template v-if="!verdict">
          <div class="asks">
            <button v-for="id in traveller.asks" :key="id" type="button" :class="[seen.includes(id) && note(id).tone, { now: talk === id }]" @click="ask(id)">
              <span>{{ askLabel(id) }}</span>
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
          <UiButton size="lg" block variant="plain" native-type="button" data-test="vf-douane-next" @click="proceed">
            {{ t(`${k}.${over ? 'last' : 'next'}`) }}
          </UiButton>
        </template>
      </div>
    </template>
  </div>
</template>

<style scoped>
.douane {
  --ink: #15131c;
  --paper: #fbf9f4;
  --poster: 'Shlag Poster', Impact, 'Arial Narrow', sans-serif;
  container: douane / size;
  position: relative;
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 0.5rem;
  min-height: 0;
  overflow: hidden;
  padding: 0 0.25rem 0.25rem;
}
.scene {
  /* hauteur du comptoir : tout ce qui est debout s'y appuie */
  --floor: 3.25rem;
  --top: 2.75rem;
  --bubble: 5rem;
  --card-w: 55%;
  position: relative;
  flex: 1;
  width: 100%;
  min-height: 0;
  max-width: 60rem;
  margin: 0 auto;
  overflow: hidden;
  border: 3px solid var(--ink);
  border-radius: 0.875rem;
  color: var(--ink);
}
.scene--cover {
  --floor: 0rem;
}

/* ---- Accueil et fin ---- */
.line {
  position: absolute;
  right: 2%;
  bottom: 2%;
  left: 2%;
  display: flex;
  justify-content: center;
  height: 32%;
}
.line img {
  width: 30%;
  height: 100%;
  object-fit: contain;
  object-position: bottom;
  filter: brightness(0);
  animation: walk-up 0.7s ease-out calc(var(--i) * 0.12s) both;
}
.notice {
  position: absolute;
  top: 46%;
  left: 50%;
  z-index: 5;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  width: min(calc(100% - 1rem), 27rem);
  max-height: calc(100% - 0.75rem);
  padding: 1rem;
  border: 3px solid var(--ink);
  border-radius: 0.75rem;
  background: var(--paper);
  text-align: center;
  transform: translate(-50%, -50%);
}
.notice--end {
  top: 50%;
  animation: hang 0.4s cubic-bezier(0.3, 1.5, 0.5, 1) 0.35s both;
}
.notice p {
  margin: 0;
  font-size: 0.9375rem;
  line-height: 1.3;
  text-wrap: balance;
}
.notice .notice__stakes {
  font-weight: 800;
}
.notice .notice__small {
  font-size: 0.8125rem;
  opacity: 0.75;
}
.notice__title {
  font: 400 1.75rem/1.05 var(--poster);
  text-transform: uppercase;
}
.notice__title--no,
.notice__title--yes {
  padding: 0.25rem 0.75rem;
  border: 4px solid;
  border-radius: 0.5rem;
  font-size: 2rem;
  rotate: -4deg;
}
.notice__title--no {
  color: #b91c1c;
}
.notice__title--yes {
  color: #15803d;
}
.notice__stars {
  color: #d97706;
  font-size: 2.25rem;
  line-height: 1;
  letter-spacing: 0.25rem;
}
.notice__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
  width: 100%;
}
/* La pancarte est claire dans les deux thèmes : son bouton secondaire aussi. */
.notice .notice__again {
  border: 2px solid var(--ink);
  color: var(--ink);
}
/* Le rideau de fer tombe à la fin du service. */
.shutter {
  position: absolute;
  inset: 0;
  z-index: 4;
  border-bottom: 6px solid var(--ink);
  background: repeating-linear-gradient(#8d93a3 0 1.25rem, #15131c 1.25rem calc(1.25rem + 3px));
  animation: shut 0.45s cubic-bezier(0.5, 0, 0.8, 0.4) both;
}

/* ---- Le portique : où on est, le rang, les erreurs permises ---- */
.gantry {
  position: absolute;
  top: 0;
  right: 0;
  left: 0;
  z-index: 6;
  display: flex;
  align-items: center;
  gap: 0.625rem;
  height: var(--top);
  padding: 0 3.25rem 0 0.625rem;
  border-bottom: 3px solid var(--ink);
  background: #ffd23f;
}
.gantry__sign {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  font: 400 1.0625rem/1.6 var(--poster);
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
}
.gantry__count {
  font-size: 0.9375rem;
  font-weight: 800;
}
.gantry__lives {
  display: flex;
  gap: 0.25rem;
  padding: 0.25rem 0.375rem;
  border-radius: 999px;
  background: #26222f;
}
.gantry__lives i {
  width: 0.75rem;
  height: 0.75rem;
  border-radius: 50%;
  background: #ff4d5e;
}
.gantry__lives i.off {
  /* une croix, pas seulement un rond éteint */
  background:
    linear-gradient(45deg, transparent 42%, #fbf9f4 42% 58%, transparent 58%),
    linear-gradient(-45deg, transparent 42%, #fbf9f4 42% 58%, transparent 58%), #57505f;
}
.gantry__lives i.lost {
  animation: life-lost 0.4s ease-in-out 0.45s 3 both;
}
.tool {
  position: absolute;
  z-index: 7;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  min-width: 2.5rem;
  height: 2.5rem;
  border: 3px solid var(--ink);
  border-radius: 0.625rem;
  background: var(--paper);
  color: var(--ink);
  font-size: 1.125rem;
  font-weight: 800;
  cursor: pointer;
}
.tool:focus-visible,
.asks button:focus-visible,
.verdict button:focus-visible {
  outline: 3px solid #38a3ff;
  outline-offset: 1px;
}
.tool--restart {
  top: 0;
  right: 0.125rem;
  border-color: transparent;
  background: none;
}
/* Sous le passeport, à sa largeur. */
.tool--dex {
  right: 0.5rem;
  bottom: 0.25rem;
  width: var(--card-w);
  background: #b3123a;
  color: #fff;
}
.tool--dex[aria-pressed='true'] {
  background: #7f0c29;
}
.tool__label {
  overflow: hidden;
  font-size: 0.8125rem;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* ---- Le verdict : à la place du voyageur, qui s'en va ---- */
.frame {
  position: absolute;
  inset: 0;
  z-index: 6;
  pointer-events: none;
  animation: flash 0.25s ease-out 0.42s both;
}
.frame--good {
  border: 6px solid #16a34a;
  border-radius: 0.625rem;
}
.frame--wrong {
  border: 6px dashed #dc2626;
  border-radius: 0.625rem;
}
.result {
  position: absolute;
  bottom: calc(var(--floor) + 0.375rem);
  left: 0.5rem;
  z-index: 5;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  width: calc(100% - var(--card-w) - 1.25rem);
  max-width: 15rem;
  padding: 0.625rem 0.25rem;
  border: 3px solid var(--ink);
  border-radius: 0.875rem;
  color: #fff;
  text-align: center;
  animation: slam 0.3s cubic-bezier(0.3, 1.6, 0.5, 1) 0.42s both;
}
.result--good {
  background: #15803d;
}
.result--wrong {
  background: #b91c1c;
}
/* rond si c'est juste, octogone de « stop » si c'est raté */
.result__sign {
  display: grid;
  place-items: center;
  width: 3.5rem;
  height: 3.5rem;
  background: #fff;
  font-size: 2.5rem;
}
.result--good .result__sign {
  border-radius: 50%;
  color: #15803d;
}
.result--wrong .result__sign {
  clip-path: polygon(30% 0, 70% 0, 100% 30%, 100% 70%, 70% 100%, 30% 100%, 0 70%, 0 30%);
  color: #b91c1c;
}
.result__title {
  font: 400 1.375rem/1.1 var(--poster);
  text-transform: uppercase;
}
.result__out {
  font-size: 0.8125rem;
  font-weight: 800;
  line-height: 1.2;
  text-wrap: balance;
}
.desk {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 3;
  height: var(--floor);
  border-top: 3px solid var(--ink);
  background: linear-gradient(#a8713f 0 0.625rem, #15131c 0.625rem calc(0.625rem + 3px), #8a5a34 0);
}

/* ---- Le voyageur ---- */
.scene :deep(.border-post) {
  --barrier-w: calc(100% - var(--card-w) + 1rem);
}
.mon {
  position: absolute;
  bottom: calc(var(--floor) - 0.25rem);
  left: 2%;
  z-index: 2;
  width: calc(100% - var(--card-w) - 6%);
  aspect-ratio: 1;
  max-height: calc(100% - var(--floor) - var(--top) - var(--bubble));
  animation: walk-up 0.7s ease-out both;
}
.mon--out {
  animation: sent-back 0.65s cubic-bezier(0.5, 0, 0.9, 0.5) 0.6s forwards;
}
.mon--in {
  animation: let-in 0.75s cubic-bezier(0.4, 0, 0.9, 0.6) 0.65s forwards;
}
.mon__act {
  position: relative;
  width: 100%;
  height: 100%;
  transform-origin: 50% 100%;
}
.mon__act--lean {
  animation: lean 0.55s ease-in-out;
}
.mon__act--shrug {
  animation: shrug 0.5s ease-in-out;
}
.mon__act--side {
  animation: side 0.6s steps(1);
}
.mon__act--pocket {
  animation: rummage 0.14s ease-in-out 5 alternate;
}
.mon__act--sing {
  animation: sway 0.7s ease-in-out 3 alternate;
}
.mon__img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: bottom;
  transform-origin: 50% 100%;
}
.mon__img--talk {
  animation: talk 0.12s ease-in-out calc(var(--hops) * 2) alternate;
}
.sweat {
  position: absolute;
  top: 8%;
  right: 10%;
  width: 13%;
  animation: sweat 0.7s ease-in 0.25s both;
}
.notes,
.stuff {
  position: absolute;
  left: 5%;
  width: 90%;
  overflow: visible;
}
.notes {
  top: -6%;
}
.stuff {
  bottom: -2%;
}
.note {
  animation: note 0.9s ease-out calc(var(--i) * 0.16s) both;
}
.drop {
  animation: drop 0.34s cubic-bezier(0.4, 1.5, 0.6, 1) calc(var(--i) * 0.09s) both;
}

/* ---- Sa carte, à côté de lui ; la fiche du Dex prend sa place ---- */
.slot {
  container: card / size;
  position: absolute;
  top: calc(var(--top) + var(--bubble) + 0.25rem);
  /* la place du bouton « Comparer avec le Dex » */
  bottom: 3rem;
  z-index: 4;
  border: 0;
  background: none;
  padding: 0;
}
.slot--card {
  right: 0.5rem;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  width: var(--card-w);
  animation: hand-over 0.35s cubic-bezier(0.2, 0.9, 0.3, 1) 0.55s both;
}
.slot--dex {
  left: 0.375rem;
  z-index: 5;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  width: calc(100% - var(--card-w) - 1.125rem);
  cursor: pointer;
  animation: open-dex 0.22s cubic-bezier(0.2, 1.3, 0.4, 1);
}
/* côte à côte, à la même taille : la photo et la signature se comparent */
.scene--dex .slot {
  width: calc(50% - 0.5625rem);
}
.scene--hit .slot--card {
  animation: thud 0.2s linear 0.16s;
}
.slot__zoom {
  display: none;
}
.scene--big .tool--dex {
  display: none;
}

/* ---- Sa réponse ---- */
.bubble {
  position: absolute;
  top: calc(var(--top) + 0.375rem);
  right: 0.5rem;
  left: 0.5rem;
  z-index: 4;
  min-height: calc(var(--bubble) - 0.75rem);
  padding: 0.375rem 0.75rem;
  border: 3px solid var(--ink);
  border-radius: 0.875rem;
  background: var(--paper);
  transform-origin: 20% 100%;
  animation: pop 0.2s cubic-bezier(0.3, 1.5, 0.5, 1);
}
/* la pointe, vers le voyageur */
.bubble::after {
  content: '';
  position: absolute;
  bottom: -0.625rem;
  left: 16%;
  width: 1rem;
  height: 1rem;
  border: solid var(--ink);
  border-width: 0 3px 3px 0;
  background: var(--paper);
  transform: rotate(45deg) skew(12deg, 12deg);
}
.bubble p {
  margin: 0;
  font-size: 0.9375rem;
  font-weight: 700;
  line-height: 1.2;
}
.bubble small {
  display: block;
  color: #1d4ed8;
  font-size: 0.75rem;
  font-weight: 800;
  line-height: 1.25;
}
.bubble small.good {
  color: #15803d;
}
.bubble small.wrong {
  color: #b91c1c;
}

/* ---- Les gestes du joueur ---- */
.side {
  display: flex;
  flex: none;
  flex-direction: column;
  justify-content: flex-end;
  gap: 0.375rem;
  width: 100%;
  min-height: 6.875rem;
  max-width: 60rem;
  margin: 0 auto;
}
.asks {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.375rem;
}
.asks button {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 3.5rem;
  overflow: hidden;
  padding: 0 0.25rem;
  border: 3px solid var(--ink);
  border-radius: 0.75rem;
  background: var(--paper);
  color: var(--ink);
  font-size: 0.75rem;
  font-weight: 800;
  line-height: 1.12;
  text-align: center;
  cursor: pointer;
}
.asks button:active,
.verdict button:active,
.tool:active {
  transform: scale(0.96);
}
.asks small {
  font-size: 0.6875rem;
  font-weight: 700;
}
.asks .ok {
  border-color: #16a34a;
}
.asks .ok small {
  color: #15803d;
}
.asks .bad {
  border-color: #e11d48;
}
.asks .bad small {
  color: #be123c;
}
.asks .maybe {
  border-color: #d97706;
}
.asks .maybe small {
  color: #9a5200;
}
.asks .seen {
  border-color: #0284c7;
}
.asks .seen small {
  color: #0369a1;
}
.asks .now {
  background: #ffe48a;
}
.verdict {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.375rem;
}
.verdict button {
  height: 3rem;
  border: 3px solid var(--ink);
  border-radius: 0.75rem;
  color: #fff;
  font: 400 1.125rem/1 var(--poster);
  letter-spacing: 0.02em;
  text-transform: uppercase;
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
  padding: 0.25rem 0.5rem 0.25rem 1.5rem;
  list-style: disc;
  font-size: 0.8125rem;
  line-height: 1.25;
}

/* ---- Large : la réponse au-dessus du voyageur, la carte sur toute la hauteur ---- */
@container douane (min-width: 31rem) {
  .scene--dex .slot {
    width: var(--card-w);
  }
  .scene:not(.scene--cover) {
    --card-w: clamp(13rem, 42%, 20rem);
  }
  .bubble {
    right: calc(var(--card-w) + 1rem);
  }
  .slot--card {
    top: calc(var(--top) + 0.5rem);
  }
  .slot--dex {
    left: auto;
    right: calc(var(--card-w) + 1rem);
    top: calc(var(--top) + 0.5rem);
    max-width: none;
    width: min(var(--card-w), calc(100% - var(--card-w) - 1.5rem));
  }
  .mon {
    left: max(2%, calc(min(100% - var(--card-w), 24rem) * 0.42 - 7.5rem));
    width: 15rem;
  }
  .scene :deep(.border-post) {
    --barrier-w: min(calc(100% - var(--card-w) - 0.5rem), 24rem);
  }
  .side {
    min-height: 3.5rem;
  }
  .side:has(.asks) {
    display: grid;
    grid-template-columns: 3fr 2fr;
  }
  .verdict button {
    height: 3.5rem;
  }
  .side:has(.why) {
    flex-direction: row;
    align-items: center;
  }
  .side:has(.why) > * {
    flex: 1;
  }
}

/* ---- Bas : plus de comptoir ni d'enseigne, la carte s'agrandit au toucher ---- */
@container card (max-height: 13rem) {
  .slot__zoom {
    display: flex !important;
  }
}
@container douane (max-height: 28rem) {
  .scene {
    --floor: 0.375rem;
    --top: 0rem;
    --bubble: 4.25rem;
    --card-w: 64%;
    --barrier-dip: 0.875rem;
  }
  .desk {
    display: none;
  }
  .result {
    left: 0.25rem;
    gap: 0.125rem;
    width: calc(100% - var(--card-w) - 0.75rem);
    padding: 0.25rem;
  }
  .result__sign {
    width: 2rem;
    height: 2rem;
    font-size: 1.375rem;
  }
  .result__title {
    font-size: 0.9375rem;
  }
  .result__out {
    font-size: 0.6875rem;
    line-height: 1.1;
  }
  .gantry {
    top: 2.75rem;
    right: auto;
    left: 0.25rem;
    gap: 0.25rem;
    height: 1.25rem;
    padding: 0 0.25rem;
    border: 2px solid var(--ink);
    border-radius: 0.375rem;
  }
  .gantry__sign {
    display: none;
  }
  .gantry__count {
    font-size: 0.6875rem;
  }
  .gantry__lives {
    gap: 0.125rem;
    padding: 0.125rem;
  }
  .gantry__lives i {
    width: 0.5rem;
    height: 0.5rem;
  }
  .tool--restart {
    top: 0.1875rem;
    right: auto;
    left: 0.1875rem;
    border-color: var(--ink);
    background: var(--paper);
  }
  .tool--dex {
    right: 0.25rem;
    bottom: 0.1875rem;
  }
  .bubble {
    top: 0.1875rem;
    right: 0.25rem;
    left: 3rem;
    min-height: 3.75rem;
    padding: 0.125rem 0.5rem;
  }
  .bubble::after {
    display: none;
  }
  .bubble p {
    font-size: 0.75rem;
  }
  .bubble small {
    font-size: 0.6875rem;
  }
  .mon {
    max-height: calc(100% - 4.25rem);
  }
  .slot {
    bottom: 2.875rem;
  }
  .slot--card {
    right: 0.25rem;
  }
  .slot__zoom {
    position: absolute;
    inset: 0;
    align-items: flex-end;
    justify-content: flex-start;
    padding: 0.375rem;
    border: 0;
    background: none;
    color: var(--ink);
    font-size: 1.125rem;
    cursor: zoom-in;
  }
  .scene--hit .slot__zoom > span {
    display: none;
  }
  .scene--big .slot__zoom {
    display: flex;
    justify-content: flex-end;
  }
  .scene--big .slot--card {
    top: 0.1875rem;
    right: 0.1875rem;
    bottom: 0.1875rem;
    z-index: 8;
    width: calc(100% - 0.375rem);
    animation: none;
  }
  .scene--dex .slot {
    top: 0.1875rem;
    bottom: 0.1875rem;
    z-index: 8;
    width: calc(50% - 0.25rem);
  }
  .scene--dex .slot--dex {
    left: 0.1875rem;
  }
  .side {
    gap: 0.25rem;
    min-height: 0;
  }
  .asks button,
  .verdict button {
    height: 2.5rem;
  }
  .asks button {
    font-size: 0.6875rem;
    line-height: 1.05;
  }
  .asks button > span {
    display: -webkit-box;
    overflow: hidden;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
  }
  .asks button:has(small) > span {
    -webkit-line-clamp: 1;
  }
  .asks small {
    font-size: 0.625rem;
    line-height: 1;
  }
  .why {
    padding-block: 0;
    font-size: 0.6875rem;
    line-height: 1.12;
  }
  .side .why + * {
    height: 2.5rem;
    min-height: 0;
    padding-block: 0;
  }
  .notice {
    top: 50%;
    gap: 0.25rem;
    padding: 0.5rem;
  }
  .notice p {
    font-size: 0.8125rem;
    line-height: 1.2;
  }
  .notice .notice__small {
    font-size: 0.75rem;
  }
  .notice__title {
    font-size: 1.375rem;
  }
  .notice__stars {
    font-size: 1.5rem;
  }
}

@keyframes walk-up {
  0% {
    opacity: 0;
    transform: translateX(-110%);
  }
  20% {
    opacity: 1;
  }
  25%,
  75% {
    translate: 0 -6%;
  }
  50% {
    translate: 0 0;
  }
}
@keyframes sent-back {
  30% {
    transform: translateX(6%) rotate(5deg);
  }
  to {
    transform: translateX(-130%) rotate(-14deg);
  }
}
@keyframes let-in {
  25%,
  75% {
    translate: 0 -6%;
  }
  50% {
    translate: 0 0;
  }
  to {
    opacity: 0;
    transform: translateX(190%);
  }
}
@keyframes talk {
  to {
    transform: translateY(-4%) scaleY(1.03);
  }
}
@keyframes lean {
  35%,
  70% {
    transform: rotate(7deg) translateX(4%);
  }
}
@keyframes shrug {
  30% {
    transform: scale(1.06, 0.9);
  }
  60% {
    transform: scale(0.96, 1.06) translateY(-3%);
  }
}
@keyframes side {
  15% {
    transform: scaleX(-1);
  }
  45% {
    transform: scaleX(1);
  }
  60% {
    transform: scaleX(-1);
  }
  85% {
    transform: scaleX(1);
  }
}
@keyframes rummage {
  from {
    transform: translateX(-3%) rotate(-3deg);
  }
  to {
    transform: translateX(3%) rotate(3deg);
  }
}
@keyframes sway {
  from {
    transform: rotate(-6deg);
  }
  to {
    transform: rotate(6deg);
  }
}
@keyframes sweat {
  from {
    opacity: 0;
    transform: translateY(-60%);
  }
  40% {
    opacity: 1;
  }
}
@keyframes note {
  from {
    opacity: 0;
    translate: 0 26px;
  }
}
@keyframes drop {
  from {
    opacity: 0;
    translate: 0 -40px;
  }
}
@keyframes hand-over {
  from {
    opacity: 0;
    transform: translate(-70%, 12%) rotate(-10deg) scale(0.5);
  }
}
@keyframes open-dex {
  from {
    opacity: 0;
    transform: translateY(1.5rem) scale(0.9);
  }
}
@keyframes thud {
  30% {
    transform: translateY(3px);
  }
  65% {
    transform: translateY(-2px);
  }
}
@keyframes pop {
  from {
    opacity: 0;
    transform: scale(0.8);
  }
}
@keyframes shut {
  from {
    transform: translateY(-100%);
  }
}
@keyframes hang {
  from {
    opacity: 0;
    transform: translate(-50%, -50%) rotate(6deg) scale(1.3);
  }
}
/* Sans animation : chaque étape apparaît à sa place finale. */
:global(html.reduce-motion .douane *) {
  animation: none !important;
  transition: none !important;
}
:global(html.reduce-motion .douane .mon--out),
:global(html.reduce-motion .douane .mon--in) {
  visibility: hidden;
}
/* Thème sombre : portique, bulles, fiches et boutons s'assombrissent aussi. */
:global(html.dark .douane .bubble),
:global(html.dark .douane .notice),
:global(html.dark .douane .tool),
:global(html.dark .douane .asks button) {
  --ink: #e9e2d0;
  --paper: #1c1a26;
  color: #f4efe2;
}
:global(html.dark .douane .tool--dex) {
  background: #8c0f2f;
}
:global(html.dark .douane .tool--dex[aria-pressed='true']) {
  background: #5e0a1f;
}
:global(html.dark .douane .gantry) {
  background: #43370f;
  color: #ffe48a;
}
:global(html.dark .douane .bubble small) {
  color: #93b4ff;
}
:global(html.dark .douane .bubble small.good),
:global(html.dark .douane .asks .ok small),
:global(html.dark .douane .notice__title--yes) {
  color: #4ade80;
}
:global(html.dark .douane .notice__title--no) {
  color: #f87171;
}
:global(html.dark .douane .asks .now) {
  background: #43370f;
  color: #ffe48a;
}
@keyframes slam {
  from {
    opacity: 0;
    transform: scale(1.8) rotate(-8deg);
  }
}
@keyframes flash {
  from {
    opacity: 0;
  }
}
@keyframes life-lost {
  50% {
    transform: scale(1.9);
    background-color: #fff;
  }
}
:global(html.reduce-motion .douane .result),
:global(html.reduce-motion .douane .frame),
:global(html.reduce-motion .douane .gantry__lives i.lost) {
  animation: none !important;
}
</style>
