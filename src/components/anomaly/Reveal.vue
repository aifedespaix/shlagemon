<script setup lang="ts">
import { allShlagemons } from '~/data/shlagemons'
import { BEAT_SECONDS } from '~/utils/anomalyScore'

/**
 * Cinématique d'annonce de l'anomalie (le Fâchisme), jouée une seule fois quand
 * le Shlagédex est complet : dernière ball, scellé, chute sur la carte, réseaux
 * qui débordent, contagion (en commençant par le Shlagémon principal), titre,
 * poing à lever, mot de Merdant.
 *
 * Elle ne se passe pas : le bouton « Passer » fuit puis abandonne. Seuls le
 * poing tenu levé et le bouton final la font avancer. Elle n'est validée qu'à
 * la fin, donc un rechargement la rejoue depuis le début.
 *
 * La mise en scène est comptée en temps de la musique (utils/anomalyScore.ts).
 *
 * Avec `replay` (revue depuis l'aide de l'anomalie), elle se ferme à tout moment
 * (croix ou Échap) et ne change rien à la partie.
 */
const props = defineProps<{ replay?: boolean }>()
const emit = defineEmits<{ (e: 'done', id: string): void }>()

const { t, locale } = useI18n()
const anomaly = useAnomalyStore()
const dex = useShlagedexStore()
const panel = useMainPanelStore()
const zone = useZoneStore()
const reduced = useReducedMotion()
const score = useAnomalyScore()

const SCENES = [
  'ball',
  'seal',
  'fall',
  'feed',
  'contagion',
  'title',
  'fist',
  'merdant',
] as const
type Scene = typeof SCENES[number]
/** Durée de chaque scène en temps ; 0 : elle attend un geste. */
const BEATS: Record<Scene, number> = {
  ball: 12,
  seal: 16,
  fall: 20,
  feed: 26,
  contagion: 20,
  title: 16,
  fist: 0,
  merdant: 0,
}

const POSTS = [
  {
    key: 'marine',
    id: 'marine-lahaine',
    pitch: 46,
    x: -4,
    y: -30,
    r: -3,
  },
  {
    key: 'eric',
    id: 'eric-zemmerde',
    pitch: 41,
    x: 5,
    y: -17,
    r: 2,
  },
  {
    key: 'jordan',
    id: 'jordan-bavardella',
    pitch: 53,
    x: -6,
    y: -4,
    r: -1,
  },
  {
    key: 'donald',
    id: 'donald-trompe',
    pitch: 36,
    x: 6,
    y: 9,
    r: 3,
  },
  {
    key: 'vladimir',
    id: 'vladimir-putain',
    pitch: 31,
    x: -3,
    y: 21,
    r: -2,
  },
  {
    key: 'pascal',
    id: 'pascal-proute',
    pitch: 60,
    x: 3,
    y: 32,
    r: 1,
  },
] as const
const ANGRY = 4_812_906
const FISTS = 2_400_000
const CONFETTI = [
  '#ffd23f',
  '#2fd597',
  '#b83dff',
  '#ff3d7f',
] as const
/** Tuiles de la carte au niveau 3 : 6 colonnes sur 8 lignes. */
const TILES = Array.from({ length: 48 }, (_, k) => `/map/main/tiles/3/${k % 6}/${Math.floor(k / 6)}.webp`)
const WAVES = [
  ['55%', '22%'],
  ['30%', '42%'],
  ['40%', '60%'],
  ['75%', '26%'],
  ['45%', '80%'],
] as const

const total = allShlagemons.length
/** Un échantillon de Shlagémons pour le mur de la contagion. */
const wall = Array.from({ length: 18 }, (_, k) => allShlagemons[Math.floor(k * allShlagemons.length / 18)])
const hero = computed(() => dex.activeShlagemon)
const heroId = computed(() => hero.value?.base.id ?? allShlagemons[0].id)
const heroName = computed(() => t((hero.value?.base ?? allShlagemons[0]).name))

const root = ref<HTMLElement | null>(null)
const scene = ref<Scene>('ball')
const landscape = useMediaQuery('(orientation: landscape)')

/** Étape à l'intérieur de la scène (voir le gabarit). */
const phase = ref(0)
const typed = ref('')
const counter = ref(0)
const shaking = ref(false)
const flash = ref<{ id: number, color: string } | null>(null)
const pulses = ref(0)
const confetti = ref<Array<{ id: number, x: number, y: number, r: number, color: string }>>([])
const posts = ref<Array<{ id: number, key: string, char: string, x: number, y: number, r: number, z: number }>>([])
const meteors = ref<Array<{ id: number, x: number }>>([])
const waves = ref(0)
const sick = ref<number[]>([])
const caps = ref({ level: 100, rarity: 100 })
const letters = ref(0)
const rules = ref(0)
const fist = ref(0)
const fistDone = ref(false)
const canFinish = ref(false)

let uid = 0
let timers: ReturnType<typeof setTimeout>[] = []
let intervals: ReturnType<typeof setInterval>[] = []
let order: number[] = []
/** Le bouton du poing est tenu. */
let holding = false

function clearAll() {
  timers.forEach(clearTimeout)
  intervals.forEach(clearInterval)
  timers = []
  intervals = []
}
/** Exécute `fn` au temps `beats` de la scène. */
function at(beats: number, fn: () => void) {
  timers.push(setTimeout(fn, beats * BEAT_SECONDS * 1000))
}
function every(ms: number, fn: () => boolean | void) {
  const iv = setInterval(() => {
    if (fn() === false)
      clearInterval(iv)
  }, ms)
  intervals.push(iv)
}
/** Fait passer `target` de 0 à `max` en `beats` temps. */
function count(max: number, beats: number, curve: number) {
  const t0 = performance.now()
  every(60, () => {
    const p = Math.min(1, (performance.now() - t0) / (beats * BEAT_SECONDS * 1000))
    counter.value = Math.round(max * p ** curve)
    return p < 1
  })
}
function format(n: number) {
  return n.toLocaleString(locale.value)
}
/** Texte tapé lettre à lettre, avec la voix « gromelot » du personnage. */
function type(text: string, beats: number, pitch: number) {
  typed.value = ''
  let i = 0
  every(beats * BEAT_SECONDS * 1000 / text.length, () => {
    typed.value = text.slice(0, ++i)
    if (i % 3 === 0 && text[i - 1] !== ' ') {
      score.tone(pitch + (text.charCodeAt(i - 1) % 7), 0.07, {
        type: 'square',
        vol: 0.05,
        cutoff: 1800,
        wet: 0.1,
      })
    }
    return i < text.length
  })
}
function burst(color = '#fff') {
  if (!reduced.value)
    flash.value = { id: ++uid, color }
}
function shake() {
  if (reduced.value)
    return
  shaking.value = false
  void nextTick(() => {
    shaking.value = true
    at(0.8, () => (shaking.value = false))
  })
}
function impact() {
  score.boom()
  shake()
  if (!reduced.value)
    pulses.value++
}

const script: Record<Scene, () => void> = {
  ball() {
    at(1, () => (phase.value = 1))
    for (let k = 0; k < 3; k++)
      at(1 + k * 1.5, () => score.tone(50 + k * 4, 0.15, { type: 'square', vol: 0.15 }))
    at(6, () => {
      phase.value = 2
      burst('#ffd23f')
      shake()
      ;[62, 66, 69, 74, 78].forEach((m, i) => score.tone(m, 1.2, {
        type: 'square',
        vol: 0.09,
        cutoff: 3500,
        wet: 0.5,
      }, i * 0.09))
      score.kick(0.7)
      if (!reduced.value) {
        confetti.value = Array.from({ length: 90 }, (_, id) => {
          const angle = Math.random() * Math.PI * 2
          const d = 20 + Math.random() * 60
          return {
            id,
            x: Math.cos(angle) * d,
            y: Math.sin(angle) * d + 35,
            r: d * 20,
            color: CONFETTI[id % 4],
          }
        })
      }
    })
    // La fête s'enraye comme un disque qu'on freine.
    at(9, () => {
      phase.value = 3
      score.tone(74, 1.8, { vol: 0.12, to: 26, cutoff: 1500 })
      score.tone(69, 1.8, { vol: 0.1, to: 21, cutoff: 1200 })
    })
    at(10, () => {
      phase.value = 4
      score.noise(0.3, 0.3, 3000)
    })
  },
  seal() {
    for (let b = 0; b < 16; b += 2) {
      at(b, () => score.kick(0.25))
      at(b + 0.35, () => score.kick(0.15))
    }
    score.tone(26, 16 * BEAT_SECONDS, { vol: 0.07, attack: 4, cutoff: 260 })
    score.noise(0.25, 0.12, 2500, 'bandpass')
    type(t('components.anomaly.Reveal.radio'), 5, 57)
    at(7, () => type(t('components.anomaly.Reveal.seal'), 4, 62))
    for (let k = 0; k < 6; k++) {
      at(10 + k * (1 - k * 0.09), () => {
        burst('#ff3d7f')
        score.tone(81, 0.12, { type: 'square', vol: 0.1 })
      })
    }
    at(12, () => score.riser(4))
  },
  fall() {
    impact()
    burst()
    score.music(4, 2, 0, 4)
    score.tone(86, 3.5 * BEAT_SECONDS, { type: 'sine', vol: 0.1, to: 50 })
    if (!reduced.value) {
      for (let k = 0; k < 14; k++) {
        at(k * 0.45, () => meteors.value.push({ id: ++uid, x: 10 + Math.random() * 85 }))
      }
    }
    WAVES.forEach((_, k) => at(3.5 + k * 2, () => {
      waves.value = k + 1
      impact()
    }))
    at(1, () => (phase.value = 1))
    at(7, () => (phase.value = 2))
    at(13, () => (phase.value = 3))
  },
  feed() {
    score.music(7, 3, 1)
    count(ANGRY, 23, 3)
    let z = 1
    const post = (k: number, x: number, y: number, r: number) => {
      const p = POSTS[k]
      posts.value.push({
        id: ++uid,
        key: p.key,
        char: p.id,
        x,
        y,
        r,
        z: z++,
      })
      score.tone(p.pitch + 12, 0.12, { type: 'square', vol: 0.12 })
      score.tone(p.pitch + 19, 0.15, { type: 'square', vol: 0.1 }, 0.07)
    }
    POSTS.forEach((p, k) => at(k * 3, () => post(k, p.x, p.y, p.r)))
    // Puis ça déborde : les mêmes reviennent de plus en plus vite.
    for (let k = 0, b = 18.5; b < 25.5; k++, b += Math.max(0.2, 1 - k * 0.09))
      at(b, () => post(k % 6, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 62, (Math.random() - 0.5) * 14))
    at(4, () => (phase.value = 1))
    at(20, () => score.riser(6))
  },
  contagion() {
    impact()
    burst('#b83dff')
    score.music(5, 3, 2)
    order = wall.map((_, i) => i).sort(() => Math.random() - 0.5)
    // D'abord le Shlagémon principal, seul, puis tous les autres.
    at(3, () => {
      phase.value = 1
      impact()
    })
    at(7, () => (phase.value = 2))
    order.forEach((n, j) => at(8 + j * (8 / wall.length), () => {
      sick.value.push(n)
      pulses.value++
      score.tone(60 + j, 0.1, { type: 'square', vol: 0.06 })
      const p = (j + 1) / wall.length
      caps.value = {
        level: Math.round(100 + 100 * p),
        rarity: Math.round(100 + 100 * p),
      }
    }))
    at(17, () => {
      phase.value = 3
      impact()
    })
  },
  title() {
    const length = t('components.anomaly.Reveal.title').replace(' ', '').length
    for (let i = 0; i < length; i++) {
      at(1 + i * 0.25, () => {
        letters.value = i + 1
        score.kick(0.5)
      })
    }
    at(4, () => {
      phase.value = 1
      burst()
      impact()
      score.music(3, 4)
    })
    for (let k = 1; k <= 3; k++) {
      at(5 + (k - 1) * 1.5, () => {
        rules.value = k
        score.snare(0.4)
      })
    }
  },
  fist() {
    let last = performance.now()
    let beat = 0
    every(33, () => {
      const now = performance.now()
      const dt = (now - last) / 1000
      last = now
      fist.value = Math.max(0, Math.min(1, fist.value + (holding
        ? dt / 4
        : -dt / 8)))
      counter.value = Math.round(1 + FISTS * fist.value ** 3)
      if (fist.value >= 1) {
        rally()
        return false
      }
    })
    // Un tambour par temps tant qu'on tient, puis la foule, puis le chœur.
    every(BEAT_SECONDS * 1000, () => {
      if (fistDone.value)
        return false
      if (!holding) {
        beat = 0
        return
      }
      const p = fist.value
      score.kick(0.3 + p * 0.4)
      if (p > 0.35)
        score.snare(p * 0.2, BEAT_SECONDS / 2)
      if (beat % 2 === 0) {
        for (const m of [
          62,
          69,
          p > 0.6
            ? 74
            : 65,
        ]) {
          score.tone(m, BEAT_SECONDS * 2, {
            vol: 0.02 + p * 0.05,
            attack: 0.15,
            cutoff: 700 + p * 2500,
            wet: 0.7,
          })
        }
      }
      beat++
    })
  },
  merdant() {
    score.cut()
    burst('#b83dff')
    type(t('components.anomaly.Reveal.merdant'), 9, 50)
    score.music(3, 1)
    at(4, () => (phase.value = 1))
    at(10, () => (canFinish.value = true))
  },
}

function enter(next: Scene) {
  clearAll()
  score.cut()
  scene.value = next
  phase.value = 0
  typed.value = ''
  counter.value = 0
  flash.value = null
  shaking.value = false
  confetti.value = []
  posts.value = []
  meteors.value = []
  waves.value = 0
  sick.value = []
  caps.value = { level: 100, rarity: 100 }
  letters.value = 0
  rules.value = 0
  resetSkip()
  script[next]()
  const beats = BEATS[next]
  if (beats)
    at(beats, () => enter(SCENES[SCENES.indexOf(next) + 1]))
}

/* Le poing : on le tient (ou on tape plusieurs fois), il retombe doucement. */
function press(e: Event) {
  if ((e as KeyboardEvent).repeat)
    return
  holding = true
  if (e instanceof PointerEvent)
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
function release() {
  holding = false
}
function rally() {
  holding = false
  fistDone.value = true
  clearAll()
  burst('#2fd597')
  impact()
  score.music(4, 4)
  at(9, () => enter('merdant'))
}

/* Le bouton « Passer » attrape la fièvre : il fuit, se fâche, puis abandonne. */
const tries = ref(0)
const skipPosition = ref<Record<string, string>>({})
const showSkip = computed(() => !props.replay && !['ball', 'fist', 'merdant'].includes(scene.value))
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
  clearAll()
  score.stop(2)
  emit('done', 'anomalyReveal')
}

/** Peut-on enchaîner sur un combat de zone sans rien casser en cours ? */
const canFight = computed(() => !props.replay && !['arena', 'trainerBattle', 'miniGame'].includes(panel.current))

function finish() {
  if (!canFinish.value)
    return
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
    ...TILES,
    ...POSTS.map(p => `/characters/${p.id}/${p.id}.webp`),
    '/characters/prof-merdant/prof-merdant.webp',
  ]
  for (const src of sources)
    new Image().src = src
}

onMounted(() => {
  window.addEventListener('keydown', onKey, true)
  preload()
  score.start()
  enter('ball')
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey, true)
  clearAll()
  score.stop(0.5)
})

const titleWords = computed(() => {
  let index = 0
  return t('components.anomaly.Reveal.title').split(' ').map(word => [...word].map(char => ({ char, index: index++ })))
})
</script>

<template>
  <Teleport to="body">
    <div
      ref="root"
      class="reveal"
      :class="{ shaking }"
      role="dialog"
      aria-modal="true"
      :aria-label="t('components.anomaly.Reveal.aria')"
    >
      <div :key="scene" class="scene" :class="[`scene-${scene}`, { striped: scene === 'title' && phase }]">
        <!-- 1 · La dernière ball -->
        <template v-if="scene === 'ball'">
          <p class="kicker">
            {{ t('components.anomaly.Reveal.captureLabel') }}
          </p>
          <div class="mon">
            <ShlagemonImage v-if="phase < 1" id="mairiousse" shiny />
            <BallIcon v-else-if="phase < 2" class="ball wobble" />
            <BallIcon v-else class="ball pop" sparkle />
          </div>
          <p class="huge" :class="{ won: phase === 2 || phase === 3, broken: phase === 4 }">
            {{ phase < 2 ? total - 1 : total }} / {{ total }}
          </p>
          <p class="say short">
            {{ phase < 2 ? t('components.anomaly.Reveal.last') : phase < 3 ? t('components.anomaly.Reveal.complete') : t('components.anomaly.Reveal.wait') }}
          </p>
          <i
            v-for="c in confetti"
            :key="c.id"
            class="confetti"
            :style="{ 'background': c.color, '--x': `${c.x}vw`, '--y': `${c.y}vh`, '--r': `${c.r}deg` }"
          />
        </template>

        <!-- 2 · Le scellé -->
        <template v-else-if="scene === 'seal'">
          <div class="portrait pop">
            <CharacterImage id="prof-merdant" :alt="t('components.anomaly.Reveal.whoMerdant')" />
          </div>
          <p class="kicker">
            {{ t('components.anomaly.Reveal.whoRadio') }}
          </p>
          <p class="say" aria-live="polite">
            {{ typed }}
          </p>
        </template>

        <!-- 3 · La chute -->
        <template v-else-if="scene === 'fall'">
          <div class="map" aria-hidden="true">
            <img v-for="src in TILES" :key="src" :src="src" alt="">
            <i
              v-for="(w, k) in WAVES.slice(0, waves)"
              :key="k"
              class="wave"
              :style="{ 'left': w[0], 'top': w[1], '--d': `${(12 - k * 1.6) * BEAT_SECONDS}s` }"
            />
          </div>
          <i v-for="m in meteors" :key="m.id" class="meteor" :style="{ left: `${m.x}%` }" />
          <p v-if="phase" :key="phase" class="caption slam" :class="{ alert: phase === 3 }" aria-live="polite">
            {{ t(`components.anomaly.Reveal.${phase === 1 ? 'lock' : phase === 2 ? 'notGift' : 'disease'}`) }}
          </p>
        </template>

        <!-- 4 · Ça se partage -->
        <template v-else-if="scene === 'feed'">
          <p class="angry">
            {{ t('components.anomaly.Reveal.angry', { n: format(counter) }) }}
          </p>
          <div
            v-for="p in posts"
            :key="p.id"
            class="post pop"
            :style="{ '--x': `${p.x}vw`, '--y': `${p.y}vh`, '--r': `${p.r}deg`, 'zIndex': p.z }"
          >
            <span class="avatar"><CharacterImage :id="p.char" alt="" /></span>
            <span class="text">
              <b>{{ t(`components.anomaly.Reveal.post.${p.key}.name`) }}</b>
              {{ t(`components.anomaly.Reveal.post.${p.key}.text`) }}
            </span>
          </div>
          <div v-if="phase" class="chyron">
            <b>{{ t('components.anomaly.Reveal.live') }}</b>
            <p><span>{{ t('components.anomaly.Reveal.ticker') }}</span></p>
          </div>
        </template>

        <!-- 5 · La contagion -->
        <template v-else-if="scene === 'contagion'">
          <p class="kicker">
            {{ phase < 2 ? t('components.anomaly.Reveal.even', { name: heroName }) : phase < 3 ? t('components.anomaly.Reveal.others') : t('components.anomaly.Reveal.changed') }}
          </p>
          <div v-if="phase < 2" class="hero pop" :class="{ sick: phase === 1 }">
            <ShlagemonImage :id="heroId" :alt="heroName" :shiny="hero?.isShiny" />
          </div>
          <template v-else>
            <div class="wall" :class="{ wide: landscape }" aria-hidden="true">
              <div v-for="(mon, i) in wall" :key="mon.id" class="pop" :class="{ sick: sick.includes(i) }">
                <ShlagemonImage :id="mon.id" alt="" />
              </div>
            </div>
            <p class="heavy purple" :class="{ slam: phase === 3 }">
              {{ t('components.anomaly.Reveal.caps', caps) }}
            </p>
          </template>
        </template>

        <!-- 6 · Le titre -->
        <template v-else-if="scene === 'title'">
          <p class="kicker">
            {{ t('components.anomaly.Reveal.kicker') }}
          </p>
          <h2 class="title" :aria-label="t('components.anomaly.Reveal.title')">
            <span v-for="(word, w) in titleWords" :key="w" aria-hidden="true">
              <span v-for="l in word" :key="l.index" class="letter" :class="{ 'slam in': letters > l.index }">{{ l.char }}</span>
            </span>
          </h2>
          <p v-for="k in rules" :key="k" class="rule slam">
            {{ t(`components.anomaly.Reveal.rule${k}`) }}
          </p>
        </template>

        <!-- 7 · Le poing -->
        <template v-else-if="scene === 'fist'">
          <p class="kicker hope">
            {{ t('components.anomaly.Reveal.whoResistance') }}
          </p>
          <div class="rally" :class="{ done: fistDone }" :style="{ '--p': fist }">
            <i class="rays" aria-hidden="true" />
            <div class="crowd" aria-hidden="true">
              <AnomalyFist v-for="k in 8" :key="k" :class="{ up: fist > k / 10 }" />
            </div>
            <AnomalyFist class="fist" />
            <div class="ally">
              <ShlagemonImage :id="heroId" :alt="heroName" :shiny="hero?.isShiny" />
            </div>
          </div>
          <p class="say short">
            {{ fistDone ? t('components.anomaly.Reveal.together') : t('components.anomaly.Reveal.resistance') }}
          </p>
          <p class="heavy hope">
            {{ counter > 1 ? t('components.anomaly.Reveal.fists', { n: format(counter) }) : t('components.anomaly.Reveal.oneFist') }}
          </p>
          <template v-if="!fistDone">
            <div class="meter" aria-hidden="true">
              <i :style="{ width: `${fist * 100}%` }" />
            </div>
            <button
              type="button"
              class="cta"
              @pointerdown.prevent="press"
              @pointerup="release"
              @pointercancel="release"
              @keydown.space.prevent="press"
              @keydown.enter.prevent="press"
              @keyup.space="release"
              @keyup.enter="release"
              @blur="release"
              @contextmenu.prevent
            >
              {{ t('components.anomaly.Reveal.hold') }}
            </button>
          </template>
        </template>

        <!-- 8 · Merdant -->
        <template v-else>
          <div class="portrait pop sick">
            <CharacterImage id="prof-merdant" :alt="t('components.anomaly.Reveal.whoMerdant')" />
          </div>
          <p class="kicker">
            {{ t('components.anomaly.Reveal.whoMerdant') }}
          </p>
          <p class="say" aria-live="polite">
            {{ typed }}
          </p>
          <p v-if="phase" class="badge slam">
            {{ t('components.anomaly.Reveal.badge') }}
          </p>
          <button v-if="canFinish" type="button" class="cta pop" @click="finish">
            {{ canFight ? t('components.anomaly.Reveal.firstFight') : props.replay ? t('components.anomaly.Reveal.quit') : t('components.anomaly.Reveal.go') }}
          </button>
        </template>
      </div>

      <i v-if="flash" :key="flash.id" class="flash" :style="{ background: flash.color }" />
      <i v-if="pulses" :key="`p${pulses}`" class="pulse" />

      <button
        v-if="showSkip"
        type="button"
        class="skip"
        :class="{ mad: tries > 0 && tries < 5 }"
        :style="skipPosition"
        @pointerdown="dodge"
        @keydown.enter="dodge"
        @keydown.space="dodge"
      >
        {{ t(`components.anomaly.Reveal.skip.s${tries}`) }}
      </button>
      <button v-if="replay" type="button" class="quit" @click="close">
        <span class="i-carbon-close" aria-hidden="true" />
        {{ t('components.anomaly.Reveal.quit') }}
      </button>
    </div>
  </Teleport>
</template>

<style scoped>
.reveal {
  --ink: #f4f1ea;
  --violet: #b83dff;
  --pink: #ff3d7f;
  --yellow: #ffd23f;
  --green: #2fd597;
  position: fixed;
  inset: 0;
  z-index: 9999;
  overflow: hidden;
  container-type: size;
  background: #0b0a10;
  color: var(--ink);
  font-family: system-ui, sans-serif;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}
.reveal.shaking {
  animation: shake 0.45s;
}
.scene {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2.5cqmin;
  padding: 5cqmin;
  text-align: center;
}
/* Le bouton « Passer » ne doit rien cacher en bas de l'écran. */
.scene-contagion {
  padding-bottom: calc(9cqmin + 60px);
}
.scene-title {
  background: #000;
}
.scene-title.striped {
  background: repeating-linear-gradient(-55deg, var(--violet) 0 6cqmin, #9a22e0 6cqmin 12cqmin);
  background-size: 200% 200%;
  animation: stripes 1.2s linear infinite;
}
.kicker {
  font:
    700 max(12px, 2.4cqmin) ui-monospace,
    Menlo,
    monospace;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--yellow);
}
.hope {
  color: var(--green);
}
.purple {
  color: var(--violet);
}
.say {
  min-height: 4.1em;
  max-width: 30ch;
  font-size: clamp(16px, 3.8cqmin, 32px);
  line-height: 1.35;
}
.say.short {
  min-height: 0;
}
.huge,
.heavy,
.title,
.angry,
.caption {
  font-family: Impact, 'Arial Narrow', system-ui, sans-serif;
  font-weight: 900;
  text-transform: uppercase;
  line-height: 0.95;
}
.huge {
  font-size: 13cqmin;
}
.huge.won {
  color: var(--yellow);
  animation: slam 0.32s cubic-bezier(0.2, 1.6, 0.4, 1) both;
}
.huge.broken {
  color: var(--violet);
  text-decoration: line-through;
  animation: broken 0.15s steps(2) 6;
}
.heavy {
  font-size: 6cqmin;
}
.mon {
  flex: none;
  width: 34cqmin;
  height: 34cqmin;
  display: flex;
  align-items: center;
  justify-content: center;
}
.ball {
  width: 16cqmin;
  height: 16cqmin;
}
.wobble {
  animation: wobble 0.94s ease-in-out infinite;
}
.portrait {
  flex: none;
  width: 42cqmin;
  height: 42cqmin;
}
.sick :deep(img) {
  filter: sepia(0.75) hue-rotate(228deg) saturate(2.6) drop-shadow(0 0 2.5cqmin var(--violet));
}
.scene-fall {
  padding: 0;
}
.map {
  position: absolute;
  left: 50%;
  top: 50%;
  width: max(100cqw, 75cqh);
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  transform: translate(-50%, -50%);
  animation: zoom 12.5s linear both;
}
.map img {
  display: block;
  width: 100%;
  aspect-ratio: 1;
}
.wave {
  position: absolute;
  width: 10px;
  height: 10px;
  margin: -5px;
  border-radius: 50%;
  background: var(--violet);
  opacity: 0.2;
  animation: wave var(--d) cubic-bezier(0.3, 0, 0.7, 1) forwards;
}
.meteor {
  position: absolute;
  top: 20%;
  width: 1.4cqmin;
  height: 22cqmin;
  border-radius: 9px;
  background: linear-gradient(transparent, var(--violet) 60%, #fff);
  opacity: 0;
  rotate: 28deg;
  animation: fall 0.8s linear;
}
.caption,
.rule {
  border: 3px solid var(--ink);
  border-radius: 14px;
  background: #17141f;
  box-shadow: 1.4cqmin 1.4cqmin 0 #000;
}
.caption {
  position: absolute;
  bottom: 18cqmin;
  width: 90%;
  padding: 3cqmin 4cqmin;
  font-size: 5.5cqmin;
}
.caption.alert {
  color: var(--pink);
}
.angry {
  position: absolute;
  top: 8cqmin;
  z-index: 200;
  font-size: 8cqmin;
  color: var(--pink);
  text-shadow: 0.6cqmin 0.6cqmin 0 #000;
  font-variant-numeric: tabular-nums;
}
.post {
  position: absolute;
  left: calc(50% - min(38cqw, 33cqmin) + var(--x));
  top: calc(50% - 6cqmin + var(--y));
  display: flex;
  gap: 2cqmin;
  align-items: center;
  width: min(76cqw, 66cqmin);
  padding: 1.8cqmin;
  border-radius: 12px;
  background: #fff;
  color: #141218;
  box-shadow: 1cqmin 1cqmin 0 #000;
  text-align: left;
  rotate: var(--r);
}
.avatar {
  flex: none;
  width: 11cqmin;
  height: 11cqmin;
  overflow: hidden;
  border-radius: 50%;
  background: var(--pink);
}
.text {
  font-size: max(13px, 2.8cqmin);
  line-height: 1.25;
}
.text b {
  display: block;
  font-size: max(12px, 2.4cqmin);
  color: #c0105a;
}
.chyron {
  position: absolute;
  inset: auto 0 0;
  z-index: 201;
  display: flex;
  background: #fff;
  color: #111;
  font-weight: 800;
  font-size: max(13px, 3cqmin);
}
.chyron b {
  padding: 2cqmin 2.5cqmin;
  background: #e1122f;
  color: #fff;
  white-space: nowrap;
}
.chyron p {
  flex: 1;
  overflow: hidden;
  padding: 2cqmin 0;
  white-space: nowrap;
  text-align: left;
}
.chyron span {
  display: inline-block;
  padding-left: 100%;
  animation: tick 18s linear infinite;
}
.hero {
  width: 56cqmin;
  height: 56cqmin;
}
.wall {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1cqmin;
  width: min(92cqw, 36cqh);
}
.wall.wide {
  grid-template-columns: repeat(6, 1fr);
  width: min(96cqw, 135cqmin);
}
.wall > div {
  aspect-ratio: 1;
  min-width: 0;
  transition: transform 0.2s;
}
.wall > .sick {
  transform: scale(1.18) rotate(-6deg);
}
.title {
  font-size: 12.5cqmin;
  text-shadow: 0.8cqmin 0.8cqmin 0 #000;
}
.title > span {
  display: inline-block;
  white-space: nowrap;
  margin: 0 0.12em;
}
.letter {
  display: inline-block;
  visibility: hidden;
}
.letter.in {
  visibility: visible;
}
.rule {
  padding: 1.6cqmin 3cqmin;
  font-weight: 800;
  font-size: max(14px, 3.4cqmin);
}
.rally {
  position: relative;
  width: 70cqmin;
  height: 40cqmin;
  flex: none;
  margin-bottom: 2cqmin;
}
.rays {
  position: absolute;
  inset: -12cqmin;
  border-radius: 50%;
  background: repeating-conic-gradient(var(--yellow) 0 9deg, transparent 9deg 22deg);
  -webkit-mask-image: radial-gradient(closest-side, #000 35%, transparent);
  mask-image: radial-gradient(closest-side, #000 35%, transparent);
  opacity: calc(var(--p) * 0.55);
  animation: spin 24s linear infinite;
}
.crowd {
  position: absolute;
  inset: auto -4cqmin 0;
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  height: 24cqmin;
}
.crowd > svg {
  width: 8cqmin;
  opacity: 0;
  transform: translateY(12cqmin);
  transition:
    transform 0.35s cubic-bezier(0.2, 1.5, 0.4, 1),
    opacity 0.2s;
}
.crowd > svg.up {
  opacity: 0.55;
  transform: translateY(0);
}
.crowd > svg:nth-child(odd) {
  height: 20cqmin;
}
.crowd > svg:nth-child(even) {
  height: 14cqmin;
}
.fist {
  position: absolute;
  left: 50%;
  bottom: 0;
  height: 100%;
  transform: translateX(-50%) translateY(calc((1 - var(--p)) * 3cqmin)) rotate(calc((var(--p) - 1) * 8deg));
  filter: drop-shadow(1cqmin 1cqmin 0 #000);
}
.rally.done .fist {
  animation: punch 0.45s cubic-bezier(0.2, 1.6, 0.4, 1);
}
.ally {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 22cqmin;
  height: 22cqmin;
}
.meter {
  width: min(70cqw, 70cqmin);
  height: 3cqmin;
  flex: none;
  overflow: hidden;
  border-radius: 99px;
  background: #2a2633;
}
.meter i {
  display: block;
  height: 100%;
  background: var(--green);
}
.badge {
  border: 2px solid var(--violet);
  border-radius: 99px;
  padding: 4px 14px;
  font:
    700 max(12px, 2.4cqmin) ui-monospace,
    Menlo,
    monospace;
  color: var(--violet);
}
.cta {
  padding: 2.4cqmin 5cqmin;
  border: 0;
  border-radius: 14px;
  background: var(--yellow);
  color: #111;
  font-weight: 900;
  font-size: max(18px, 5cqmin);
  box-shadow: 1cqmin 1cqmin 0 #000;
  cursor: pointer;
  touch-action: none;
}
.skip,
.quit {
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
.skip {
  right: 3cqmin;
  bottom: calc(9cqmin + env(safe-area-inset-bottom));
  transition:
    left 0.2s,
    top 0.2s;
}
.skip.mad {
  background: var(--violet);
  animation: shake 0.3s infinite;
}
.quit {
  top: calc(12px + env(safe-area-inset-top));
  left: 12px;
}
.cta:focus-visible,
.skip:focus-visible,
.quit:focus-visible {
  outline: 3px solid var(--yellow);
  outline-offset: 2px;
}
.flash,
.pulse {
  position: absolute;
  inset: 0;
  z-index: 250;
  pointer-events: none;
  opacity: 0;
  animation: flash 0.5s ease-out;
}
.pulse {
  box-shadow: inset 0 0 12cqmin var(--violet);
}
.confetti {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 1.4cqmin;
  height: 2.4cqmin;
  animation: confetti 1.6s cubic-bezier(0.1, 0.7, 0.6, 1) forwards;
}
.slam {
  animation: slam 0.32s cubic-bezier(0.2, 1.6, 0.4, 1) both;
}
.pop {
  animation: pop 0.3s cubic-bezier(0.2, 1.5, 0.4, 1) both;
}
@keyframes slam {
  from {
    transform: scale(2.6);
    opacity: 0;
  }
}
@keyframes pop {
  from {
    transform: scale(0.3);
    opacity: 0;
  }
}
@keyframes punch {
  from {
    scale: 1.35;
  }
}
@keyframes shake {
  15% {
    transform: translate(-2cqmin, 1cqmin);
  }
  35% {
    transform: translate(1.8cqmin, -1cqmin);
  }
  55% {
    transform: translate(-1cqmin, 0.6cqmin);
  }
  75% {
    transform: translate(0.6cqmin, -0.4cqmin);
  }
}
@keyframes wobble {
  25% {
    transform: rotate(-16deg);
  }
  75% {
    transform: rotate(16deg);
  }
}
@keyframes broken {
  50% {
    transform: translate(1cqmin, -0.6cqmin);
    filter: invert(1);
  }
}
@keyframes flash {
  from {
    opacity: 0.85;
  }
  to {
    opacity: 0;
  }
}
@keyframes confetti {
  to {
    transform: translate(var(--x), var(--y)) rotate(var(--r));
    opacity: 0;
  }
}
@keyframes zoom {
  from {
    transform: translate(-50%, -50%) scale(1.5);
  }
  to {
    transform: translate(-50%, -50%) scale(1.05);
  }
}
@keyframes wave {
  to {
    transform: scale(280);
    opacity: 0.22;
  }
}
@keyframes fall {
  from {
    transform: translateY(-70cqh);
    opacity: 1;
  }
  to {
    transform: translateY(40cqh);
    opacity: 0;
  }
}
@keyframes stripes {
  to {
    background-position: 27.8cqmin 19.5cqmin;
  }
}
@keyframes tick {
  to {
    transform: translateX(-100%);
  }
}
@keyframes spin {
  to {
    rotate: 1turn;
  }
}
@media (prefers-reduced-motion: reduce) {
  .reveal *,
  .reveal.shaking {
    animation: none !important;
  }
  .flash,
  .pulse,
  .meteor,
  .confetti {
    display: none;
  }
  .chyron span {
    padding-left: 0;
  }
}
</style>
