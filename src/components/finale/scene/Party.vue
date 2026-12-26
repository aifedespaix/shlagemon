<script setup lang="ts">
import { ANOMALY_MAX_LEVEL, ANOMALY_MAX_RARITY } from '~/constants/progression'
import { BEAT_SECONDS } from '~/utils/anomalyScore'
import { formatPlaytime } from '~/utils/dexStats'
import { formatCompact } from '~/utils/formatCompact'
import FinaleFrame from '../Frame.vue'

/**
 * La fête au bar de Boule puis le générique, avec les chiffres de la partie. Il
 * finit sur « contaminations restantes : 0 », qui passe à 1.
 */
const STAT_SECONDS = 1.5
const TEXT_SECONDS = 3
const VILLAGES = [
  'village10',
  'village20',
  'village100',
] as const
const CONFETTI = [
  '#ffd23f',
  '#2fd597',
  '#ff3d7f',
  '#5fb8ff',
  '#fff',
]

const { t, locale } = useI18n()
const { score, crew, reduced, burst, shake, pulse, next, at, every } = useAnomalyScene()
const key = (k: string) => t(`components.finale.Cinematic.party.${k}`)
const { disco, stop: stopMusic } = useFinaleMusic(score, every)

const dex = useShlagedexStore()
const player = usePlayerStore()
const playtime = usePlaytimeStore()
const stats = useStatsStore()

const amount = (n: number) => formatCompact(n, locale.value)
const captures = dex.shlagemons.reduce((sum, mon) => sum + (mon.captureCount || 1), 0)
const maxed = dex.shlagemons.filter(m => m.lvl >= ANOMALY_MAX_LEVEL && m.rarity >= ANOMALY_MAX_RARITY).length

interface Card { title: string, value: string }
const cards: Card[] = [
  {
    title: key('time'),
    value: formatPlaytime(playtime.seconds),
  },
  {
    title: key('captures'),
    value: amount(captures),
  },
  {
    title: key('clicks'),
    value: amount(stats.clicks),
  },
  {
    title: key('maxed'),
    value: amount(maxed),
  },
  ...VILLAGES.map(id => ({
    title: t(`data.zones.villages.${id}.name`),
    value: t(`components.anomaly.Epilogue.${id}`),
  })),
  {
    title: key('by'),
    value: key('thanks'),
  },
]

const STATS = 4
const card = ref(-1)
const infections = ref<0 | 1 | null>(null)
const confetti = ref<Array<{ id: number, x: number, color: string, delay: number }>>([])
let uid = 0

function throwConfetti(count = 14) {
  if (reduced.value)
    return
  confetti.value = [
    ...confetti.value.slice(-42),
    ...Array.from({ length: count }, () => ({
      id: ++uid,
      x: Math.random() * 100,
      color: CONFETTI[uid % 5],
      delay: Math.random() * 0.25,
    })),
  ]
}

/** Chaque tape fait brailler le bar plus fort. */
let taps = 0
function cheer() {
  const n = Math.min(taps++, 12)
  score.chant(62 + [0, 4, 7, 12][n % 4], 0.35, 0.09 + n * 0.008, 'hey')
  score.clap(0.3)
  pulse()
  throwConfetti()
}

onMounted(() => {
  score.anthem()
  throwConfetti(24)
  shake()
  let beat = 0
  every(BEAT_SECONDS * 1000, () => {
    if (infections.value !== null)
      return false
    beat++
    if (beat % 4 === 0)
      throwConfetti(8)
  })
  const first = 6
  let start = first
  cards.forEach((_, i) => {
    at(start, () => {
      card.value = i
      score.tone(74 + (i % 5) * 2, 0.2, { type: 'triangle', vol: 0.12, wet: 0.5 })
    })
    start += (i < STATS
      ? STAT_SECONDS
      : TEXT_SECONDS) / BEAT_SECONDS
  })
  // Après la fanfare, on passe en boîte : la fête change d'air au lieu de boucler.
  at(21, () => disco())
  const length = start
  at(length, () => {
    stopMusic()
    score.cut()
    card.value = -1
    confetti.value = []
    infections.value = 0
    score.kick(0.8)
  })
  at(length + 5, () => {
    infections.value = 1
    burst('#b83dff')
    shake()
    score.boom()
    score.tone(37, 3, {
      vol: 0.2,
      cutoff: 500,
      to: 25,
      wet: 0.7,
    })
    score.tone(38.5, 3, {
      vol: 0.14,
      cutoff: 700,
      to: 25.5,
      wet: 0.7,
    })
  })
  at(length + 11, next)
})
</script>

<template>
  <FinaleFrame class="party" :class="{ over: infections !== null }">
    <template #backdrop>
      <i class="rays" aria-hidden="true" />
      <span class="rain" aria-hidden="true" data-motion-only>
        <i v-for="c in confetti" :key="c.id" :style="{ left: `${c.x}%`, background: c.color, animationDelay: `${c.delay}s` }" />
      </span>
    </template>
    <template #top>
      <p v-if="infections === null" class="banner anomaly-heavy">
        {{ t('components.finale.Cinematic.party.banner', { name: player.pseudo || key('champion') }) }}
      </p>
    </template>
    <div v-if="infections === null" class="crew">
      <span v-for="(mon, i) in crew.slice(0, 9)" :key="mon.id" class="mate" :style="{ animationDelay: `${-(i % 2) * BEAT_SECONDS / 2}s` }">
        <ShlagemonImage :id="mon.id" :shiny="mon.shiny" :ultra="mon.ultra" />
      </span>
      <p class="chant anomaly-heavy">
        {{ key('chant') }}
      </p>
    </div>
    <div v-else class="left">
      <p>{{ key('infections') }}</p>
      <p :key="infections" class="digit anomaly-slam" :class="{ sick: infections }">
        {{ infections }}
      </p>
    </div>
    <template v-if="card >= 0" #caption>
      <span :key="card" class="card anomaly-pop">
        <small>{{ cards[card].title }}</small>
        <span :class="{ big: card < STATS }">{{ cards[card].value }}</span>
      </span>
    </template>
    <template #action>
      <button v-if="infections === null" type="button" class="anomaly-cta" @click="cheer">
        {{ key('tap') }}
      </button>
    </template>
  </FinaleFrame>
</template>

<style scoped>
.party {
  background: #24104a;
}
.over {
  background: #050507;
}
.rays {
  position: absolute;
  inset: -40cqmax;
  background: repeating-conic-gradient(#7c2ae8 0 8deg, #5a17b8 8deg 16deg);
  animation: spin 30s linear infinite;
}
.over .rays {
  display: none;
}
.rain {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}
.rain i {
  position: absolute;
  top: -4%;
  width: 1.6cqmin;
  height: 2.8cqmin;
  animation: fall 2.6s linear forwards;
}
.banner {
  padding: 0.3em 0.6em;
  background: var(--yellow);
  color: #111;
  font-size: max(18px, 5cqmin);
  rotate: -2deg;
}
.crew {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  grid-template-rows: repeat(3, minmax(0, 1fr)) auto;
  gap: 1cqmin;
  max-width: 620px;
  margin: auto;
}
.mate {
  min-height: 0;
  animation: hop 0.3125s ease-out infinite alternate;
}
.mate:first-child {
  scale: 1.2;
}
.chant {
  grid-column: 1 / -1;
  justify-self: center;
  padding: 0.3em 0.6em;
  background: #000;
  font-size: clamp(20px, 5.4cqmin, 40px);
}
.card {
  display: grid;
  gap: 2px;
  text-align: center;
}
.card small {
  font-family: var(--vhs);
  font-size: 0.95em;
  text-transform: uppercase;
  opacity: 0.75;
}
.card .big {
  font-family: var(--poster);
  font-size: 2.2em;
  line-height: 1;
}
.left {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-family: var(--vhs);
  font-size: max(24px, 6cqmin);
}
.digit {
  font-family: var(--poster);
  font-size: 40cqmin;
  line-height: 1;
}
.digit.sick {
  color: var(--violet);
}
@keyframes spin {
  to {
    rotate: 1turn;
  }
}
@keyframes hop {
  to {
    translate: 0 -2cqmin;
  }
}
@keyframes fall {
  to {
    top: 104%;
    rotate: 3turn;
  }
}
</style>
