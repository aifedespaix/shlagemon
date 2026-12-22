<script setup lang="ts">
import { allies, followers, headliners } from '~/data/anomalyFascists'
import { BEAT_SECONDS } from '~/utils/anomalyScore'
import { formatExact } from '~/utils/formatCompact'
import { HAPTIC, vibrate } from '~/utils/haptics'

/**
 * Le soulèvement : on maintient le bouton, les Shlagémons du joueur surgissent
 * partout et grandissent, puis les gens, les pancartes et la forêt de poings.
 * Un temps de silence, et le poing part : les fascistes volent en éclats.
 */
const HOLD_SECONDS = 9
const FISTS = 4_812_906
/** Seuils des quatre vagues. */
const STAGES = [0, 0.24, 0.5, 0.76]
const STAGE_COLORS = [
  '#fff',
  '#2fd597',
  '#ffd23f',
  '#ff3d7f',
]
/** Couleurs des poings de la foule : [aplat, ombre]. */
const SKINS = [
  ['#2fd597', '#168a60'],
  ['#ffd23f', '#c4930f'],
  ['#ff7fae', '#c23f74'],
  ['#8b5a3c', '#5e3820'],
  ['#e8b48c', '#b47b52'],
  ['#5fb8ff', '#2b7cc0'],
]

const { t, locale } = useI18n()
const { score, landscape, crew, burst, shake, impact, pulse, next, at, every, clear, tick } = useAnomalyScene()

const power = ref(0)
const held = ref(false)
const button = ref<{ wave: () => void } | null>(null)
const stage = computed(() => STAGES.findLastIndex(s => power.value >= s))
const state = ref<'rising' | 'hush' | 'strike'>('rising')
const kicked = ref(0)
const fists = computed(() => Math.round(1 + (FISTS - 1) * power.value ** 3))
const everyone = [
  ...headliners,
  ...followers,
]

/**
 * Places des Shlagémons : une grille tremblée sur tout l'écran, sauf le centre
 * où se joue l'action. Les bords arrivent en premier, le centre à la fin.
 */
const team = computed(() => {
  const [columns, rows] = landscape.value
    ? [7, 5]
    : [4, 8]
  const spots: Array<{ x: number, y: number, far: number }> = []
  for (let i = 0; i < columns * rows; i++) {
    const x = ((i % columns) + 0.5 + Math.sin(i * 12.9) * 0.22) / columns
    const y = (Math.floor(i / columns) + 0.5 + Math.sin(i * 7.3) * 0.2) / rows
    const middle = landscape.value
      ? Math.abs(x - 0.5) < 0.12
      : Math.abs(y - 0.5) < 0.27 && Math.abs(x - 0.5) < 0.34
    if (!middle)
      spots.push({ x, y, far: Math.abs(x - 0.5) + Math.abs(y - 0.5) + Math.sin(i * 3.1) * 0.25 })
  }
  spots.sort((a, b) => b.far - a.far)
  // Le principal est au centre, avec le poing : les autres l'entourent.
  return crew.value.slice(1, spots.length + 1).map((mon, i, list) => ({
    ...mon,
    from: 0.03 + i / list.length * 0.8,
    style: {
      left: `${spots[i].x * 100}%`,
      top: `${spots[i].y * 100}%`,
      zIndex: 17 + Math.round(spots[i].y * 8),
    },
  }))
})
/** Taille d'un Shlagémon : il surgit petit et grandit jusqu'à la fin. */
function growth(from: number) {
  return power.value < from
    ? 0
    : 0.45 + (power.value - from) * 1.25
}

const crowd = Array.from({ length: 44 }, (_, i) => ({
  from: 0.12 + (i * 17 % 44) / 44 * 0.8,
  style: {
    '--fist': SKINS[i % 6][0],
    '--fist-shade': SKINS[i % 6][1],
    'left': `${(i * 37) % 100}%`,
    'bottom': `${(i % 4) * 5 - 5}cqmin`,
    'width': `${11 + i % 3 * 3}cqmin`,
    'zIndex': 12 - i % 4,
    'animationDelay': `${-(i % 5) * 0.12}s`,
  },
}))
const signs = Array.from({ length: 8 }, (_, i) => ({
  text: t(`components.anomaly.Reveal.uprising.sign${i}`),
  from: 0.52 + i * 0.045,
  left: landscape.value
    ? [3, 74, 20, 64, 5, 72, 24, 60][i]
    : [3, 50, 8, 46, 4, 52, 6, 44][i],
  top: landscape.value
    ? [20, 16, 6, 5, 52, 50, 74, 76][i]
    : [7, 10, 16, 19, 24, 72, 78, 84][i],
}))

const label = computed(() => t(`components.anomaly.Reveal.uprising.${held.value
  ? `press${Math.max(0, stage.value)}`
  : 'hold'}`))

function strike() {
  state.value = 'hush'
  held.value = false
  clear()
  score.cut()
  score.riser(2)
  at(2.2, () => {
    state.value = 'strike'
    vibrate(HAPTIC.close)
    burst()
    impact()
    score.kick(1)
    score.clap(0.5)
    score.chant(57, 1.6, 0.16, 'hey')
    score.chant(69, 1.6, 0.16, 'hey')
    // Verre brisé, puis les têtes retombent.
    for (let i = 0; i < 14; i++)
      score.tone(84 + (i * 7) % 19, 0.2, { type: 'triangle', vol: 0.09, wet: 0.5 }, i * 0.035)
    tick(t('components.anomaly.Reveal.uprising.strike'), 45)
  })
  at(3.4, () => {
    burst('#ffd23f')
    shake()
  })
  at(7.5, next)
}

watch(stage, (now, before) => {
  if (now <= before || state.value !== 'rising')
    return
  burst(STAGE_COLORS[now])
  impact()
  tick(t(`components.anomaly.Reveal.uprising.line${now}`), 55 + now * 3)
  vibrate(HAPTIC.commit)
})

onMounted(() => {
  tick(t('components.anomaly.Reveal.uprising.line0'), 55)
  let last = performance.now()
  let arrived = 0
  every(33, () => {
    const now = performance.now()
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    power.value = Math.max(0, Math.min(1, power.value + (held.value
      ? dt / HOLD_SECONDS
      : -dt / 22)))
    // Un « plop » par Shlagémon qui surgit.
    const count = team.value.filter(mon => power.value >= mon.from).length
    if (count > arrived)
      score.tone(62 + (count * 5) % 24, 0.12, { type: 'triangle', vol: 0.16, to: 74 + (count * 5) % 24 })
    arrived = count
    if (power.value >= 1) {
      strike()
      return false
    }
  })
  // Chaque vague ajoute une couche et monte d'un ton : tambour, mains, foule, chœur.
  let beat = 0
  every(BEAT_SECONDS * 1000, () => {
    if (!held.value) {
      beat = 0
      return
    }
    const k = Math.max(0, stage.value)
    const key = 62 + k * 2
    const half = BEAT_SECONDS / 2
    const note = [0, 7, 8, 7][beat % 4]
    score.kick(0.45 + k * 0.12)
    kicked.value++
    pulse()
    button.value?.wave()
    vibrate(HAPTIC.tick)
    if (k > 0) {
      score.snare(0.14 + k * 0.05, half)
      for (const o of [0, half])
        score.tone(key - 24, half * 0.8, { vol: 0.15, cutoff: 500 }, o)
    }
    if (k > 1) {
      score.clap(0.25, half)
      score.chant(key + note, BEAT_SECONDS * 0.9, 0.06)
    }
    if (k > 2) {
      score.chant(key - 12 + note, BEAT_SECONDS * 0.9, 0.08)
      score.chant(key + 12 + [0, 3, 5, 3][beat % 4], BEAT_SECONDS * 0.9, 0.04)
      score.tone(key + 12 + note, BEAT_SECONDS, { vol: 0.09, cutoff: 3500 })
      if (beat % 2)
        score.chant(74, 0.25, 0.12, 'hey', half)
    }
    beat++
  })
})
</script>

<template>
  <div class="anomaly-scene uprising" :class="`is-${state}`" :style="{ '--p': power }">
    <i class="rays" aria-hidden="true" />
    <div class="layer" aria-hidden="true">
      <span v-for="(f, i) in crowd" :key="i" class="hand" :class="{ up: power >= f.from }" :style="f.style">
        <AnomalyFist />
      </span>
      <span v-for="mon in team" :key="mon.id" class="mate" :style="{ ...mon.style, '--size': growth(mon.from) }">
        <span class="hop"><ShlagemonImage :id="mon.id" :shiny="mon.shiny" :ultra="mon.ultra" /></span>
      </span>
      <span v-for="(id, i) in allies" :key="id" class="ally" :class="{ up: power >= STAGES[2] + i * 0.03 }" :style="{ left: `${[2, 84, 14, 72, 26, 60][i]}%`, animationDelay: `${i * 0.1}s` }">
        <CharacterImage :id="id" alt="" />
      </span>
      <span v-for="(sign, i) in signs" :key="i" class="sign anomaly-heavy" :class="{ up: power >= sign.from }" :style="{ 'left': `${sign.left}%`, 'top': `${sign.top}%`, '--r': `${i % 2 ? 5 : -6}deg` }">
        {{ sign.text }}
      </span>
    </div>

    <div v-if="state === 'strike'" class="layer front" data-motion-only aria-hidden="true">
      <span
        v-for="(f, i) in everyone"
        :key="f.id"
        class="shard"
        :style="{ '--x': `${Math.cos(i * 2.4) * (70 + i % 5 * 8)}cqmax`, '--y': `${Math.sin(i * 2.4) * (70 + i % 5 * 8)}cqmax`, '--r': `${i % 2 ? 900 : -900}deg`, 'animationDuration': `${1.1 + (i % 5) * 0.16}s` }"
      >
        <CharacterImage :id="f.id" alt="" :icon="f.icon" />
      </span>
    </div>

    <div class="center">
      <p class="anomaly-kicker who">
        {{ t('components.anomaly.Reveal.uprising.who') }}
      </p>
      <div class="banner">
        <div class="arm">
          <AnomalyFist :key="kicked" class="fist" :class="{ pump: kicked && state === 'rising' }" />
        </div>
        <div class="hero" aria-hidden="true">
          <ShlagemonImage :id="crew[0].id" :shiny="crew[0].shiny" :ultra="crew[0].ultra" />
        </div>
      </div>
      <p class="anomaly-heavy line" aria-live="polite">
        <AnomalyWords :text="state === 'hush' ? t('components.anomaly.Reveal.uprising.together') : state === 'strike' ? t('components.anomaly.Reveal.uprising.strike') : t(`components.anomaly.Reveal.uprising.line${Math.max(0, stage)}`)" />
      </p>
      <template v-if="state === 'rising'">
        <p class="anomaly-heavy tally">
          {{ fists > 1 ? t('components.anomaly.Reveal.uprising.many', { n: formatExact(fists, locale) }) : t('components.anomaly.Reveal.uprising.one') }}
        </p>
        <AnomalyPressButton ref="button" v-model="held" :label="label" :progress="power" />
      </template>
    </div>
  </div>
</template>

<style scoped>
.uprising {
  background: #0b0a10;
}
.rays {
  position: absolute;
  inset: -30cqmax;
  background: repeating-conic-gradient(var(--red) 0 7deg, #7d0a1a 7deg 15deg);
  opacity: calc(var(--p) * 0.85);
  animation: spin 40s linear infinite;
}
.layer {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}
.front {
  z-index: 40;
}
.mate {
  position: absolute;
  width: 26cqmin;
  height: 26cqmin;
  translate: -50% -50%;
  transform: scale(var(--size));
  transition: transform 0.35s cubic-bezier(0.2, 1.8, 0.4, 1);
}
.hop {
  display: block;
  width: 100%;
  height: 100%;
  animation: hop calc(var(--beat) / 2) ease-out infinite alternate;
}
.mate:nth-child(odd) .hop {
  animation-delay: calc(var(--beat) / -2);
}
.hand {
  position: absolute;
  translate: -50% 0;
  transform: translateY(220%);
  transition: transform 0.4s cubic-bezier(0.2, 1.6, 0.4, 1);
  animation: hop calc(var(--beat) / 2) ease-out infinite alternate;
}
.hand svg {
  display: block;
  width: 100%;
}
.hand.up {
  transform: none;
}
.ally {
  position: absolute;
  bottom: 0;
  z-index: 14;
  width: 24cqmin;
  height: 30cqmin;
  transform: translateY(120%);
  transition: transform 0.5s cubic-bezier(0.2, 1.5, 0.4, 1);
  animation: hop calc(var(--beat) / 2) ease-out infinite alternate;
}
.ally.up {
  transform: none;
}
.sign {
  position: absolute;
  z-index: 26;
  max-width: 42cqw;
  padding: 1.4cqmin 2.2cqmin;
  border: 0.5cqmin solid #000;
  background: var(--paper);
  color: #111;
  font-size: max(13px, 3.2cqmin);
  rotate: var(--r);
  transform: scale(0);
  transition: transform 0.3s cubic-bezier(0.2, 1.8, 0.4, 1);
}
.sign.up {
  transform: none;
  animation: wag var(--beat) ease-in-out infinite alternate;
}
.sign::after {
  content: '';
  position: absolute;
  z-index: -1;
  left: 50%;
  top: 100%;
  width: 1cqmin;
  height: 12cqmin;
  background: #a56f2c;
}
.center {
  position: relative;
  z-index: 30;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.8cqmin;
  width: 100%;
}
.who {
  padding: 0.6cqmin 1.6cqmin;
  background: #000;
  color: var(--green);
  opacity: calc(1 - var(--p) * 4);
}
.banner {
  position: relative;
  width: 60cqmin;
  height: min(44cqmin, 36cqh);
}
.arm {
  position: absolute;
  left: 50%;
  bottom: 0;
  height: 100%;
  translate: -50% 0;
  transform: scale(calc(0.72 + var(--p) * 0.38)) rotate(calc((var(--p) - 1) * 10deg));
  transform-origin: bottom;
}
.fist {
  display: block;
  height: 100%;
  transform-origin: bottom;
}
.fist.pump {
  animation: pump var(--beat) cubic-bezier(0.1, 0.8, 0.3, 1);
}
.hero {
  position: absolute;
  right: 0;
  bottom: 0;
  width: 24cqmin;
  height: 24cqmin;
  transform: scale(calc(0.8 + var(--p) * 0.5));
  transform-origin: bottom left;
}
.line,
.tally {
  padding: 0.8cqmin 2.4cqmin;
  background: #000;
}
.line {
  max-width: 92cqw;
  font-size: max(22px, 5.6cqmin);
}
.tally {
  font-size: max(17px, 4cqmin);
  color: var(--green);
  font-variant-numeric: tabular-nums;
}
/* Le souffle est retenu : tout s'arrête, on n'entend plus que la montée. */
.is-hush :is(.hop, .hand, .ally, .sign, .rays) {
  animation-play-state: paused;
}
.is-hush .layer {
  filter: grayscale(1) brightness(0.35);
}
.is-hush .arm {
  transform: translateY(6cqmin) scale(0.8);
  transition: transform 1.1s cubic-bezier(0.5, 0, 0.2, 1);
}
.is-strike .arm {
  animation: strike 0.5s cubic-bezier(0.2, 1.4, 0.4, 1) both;
}
.is-strike .rays {
  background: repeating-conic-gradient(var(--yellow) 0 7deg, var(--green) 7deg 15deg);
  opacity: 1;
}
.is-strike .hero {
  opacity: 0;
}
.is-strike .line {
  background: none;
  font-size: 15cqmin;
  color: #fff;
  text-shadow:
    1cqmin 1cqmin 0 #000,
    -0.4cqmin -0.4cqmin 0 #000,
    0.4cqmin -0.4cqmin 0 #000,
    -0.4cqmin 0.4cqmin 0 #000;
}
.shard {
  position: absolute;
  left: 50%;
  top: 42%;
  width: 18cqmin;
  height: 18cqmin;
  margin: -9cqmin;
  overflow: hidden;
  border: 0.5cqmin solid #000;
  border-radius: 50%;
  background: var(--red);
  animation: shard 1.2s cubic-bezier(0.1, 0.6, 0.4, 1) forwards;
}
@keyframes spin {
  to {
    rotate: 1turn;
  }
}
@keyframes hop {
  to {
    translate: var(--hop-x, 0) -1.8cqmin;
  }
}
.hand {
  --hop-x: -50%;
}
@keyframes wag {
  from {
    rotate: calc(var(--r) - 4deg);
  }
  to {
    rotate: calc(var(--r) + 4deg);
  }
}
@keyframes pump {
  25% {
    transform: translateY(-5cqmin) scale(1.1, 1.16);
  }
}
@keyframes strike {
  from {
    transform: translateY(6cqmin) scale(0.8);
  }
  40% {
    transform: translateY(-4cqmin) scale(2.6);
  }
  to {
    transform: scale(1.35);
  }
}
@keyframes shard {
  from {
    transform: scale(0.3);
  }
  to {
    transform: translate(var(--x), var(--y)) rotate(var(--r)) scale(1.4);
  }
}
</style>
