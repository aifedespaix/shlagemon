<script setup lang="ts">
/**
 * L'appel de Merdant sur un vieux poste : on cherche la fréquence dans la
 * neige, le texte se décode caractère par caractère, se corrompt, puis le
 * signal meurt au milieu d'un mot.
 */
const GLYPHS = '█▓▒░#%&/\\<>*+=?01§$'
/** Fréquence de la bande d'une petite radio, pour toutes les voix. */
const BAND = 1500

const { t } = useI18n()
const { score, reduced, burst, shake, impact, next, at, every, ramp, babble } = useAnomalyScene()

const step = ref<'tuning' | 'line1' | 'line2' | 'lost'>('tuning')
const spoken = ref('')
const shown = ref('')
const frequency = ref(76.2)
/** Netteté de la réception, de 0 (neige) à 1. */
const signal = ref(0.05)
const bars = ref(Array.from<number>({ length: 36 }).fill(0.1))
const snow = ref<HTMLCanvasElement | null>(null)
let talking = false

const glyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]

/** Décode `text` de gauche à droite, avec une traîne de parasites. */
function decode(text: string, beats: number, pitch: number) {
  spoken.value = text
  if (reduced.value) {
    shown.value = text
    babble(text, beats, pitch, BAND)
    return
  }
  let clear = 0
  talking = true
  babble(text, beats, pitch, BAND)
  ramp(beats, (p) => {
    clear = Math.floor(text.length * p)
    if (p >= 1)
      talking = false
  })
  every(50, () => {
    if (spoken.value !== text)
      return false
    const noise = (1 - signal.value) * 0.3 + 0.012
    let out = ''
    for (let i = 0; i < Math.min(text.length, clear + 7); i++) {
      const char = text[i]
      out += char !== ' ' && (i >= clear || Math.random() < noise)
        ? glyph()
        : char
    }
    shown.value = out
  })
}

/** Neige de télévision, dessinée petite et agrandie sans lissage. */
function drawSnow() {
  const canvas = snow.value
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx)
    return
  const image = ctx.createImageData(canvas.width, canvas.height)
  const pixels = new Uint32Array(image.data.buffer)
  for (let i = 0; i < pixels.length; i++) {
    const v = Math.random() * 255 | 0
    pixels[i] = 0xFF000000 | v << 16 | v << 8 | v
  }
  ctx.putImageData(image, 0, 0)
}

onMounted(() => {
  drawSnow()
  if (!reduced.value)
    every(66, drawSnow)
  every(70, () => {
    bars.value = bars.value.map((_, i) => talking
      ? 0.2 + Math.abs(Math.sin(performance.now() / 90 + i * 0.9)) * Math.random() * 0.8
      : 0.05 + Math.random() * 0.12)
  })

  // On tourne le bouton : la fréquence file, une station passe, puis Merdant.
  score.radio(3.2, 0.22)
  score.tone(90, 2.2, { type: 'sine', vol: 0.05, to: 58 })
  score.tone(52, 1.2, { type: 'sine', vol: 0.05, to: 86 }, 1)
  ramp(4, (p) => {
    frequency.value = 76.2 + 12.6 * p + Math.sin(p * 22) * (1 - p) * 3
    signal.value = 0.05 + Math.max(0, Math.sin(p * 9)) * 0.3
  })
  at(4, () => {
    step.value = 'line1'
    signal.value = 0.9
    burst('#2fd597')
    score.tone(81, 0.1, { type: 'square', vol: 0.12, band: BAND })
    score.tone(88, 0.14, { type: 'square', vol: 0.12, band: BAND }, 0.12)
    score.radio(11, 0.045)
    decode(t('components.anomaly.Reveal.radio.line1'), 5.5, 57)
  })
  for (let b = 4; b < 18; b += 2) {
    at(b, () => score.kick(0.22))
    at(b + 0.35, () => score.kick(0.14))
  }
  // Un trou de réception entre les deux phrases.
  at(10.2, () => {
    signal.value = 0.25
    shake()
    score.noise(0.5, 0.3, 2500, 'bandpass')
  })
  at(11, () => {
    step.value = 'line2'
    signal.value = 0.75
    decode(t('components.anomaly.Reveal.radio.line2'), 7, 63)
  })
  for (let k = 0; k < 7; k++) {
    at(14 + k * (0.9 - k * 0.06), () => {
      burst('#ff3d7f')
      signal.value = 0.7 - k * 0.08
      score.tone(81, 0.12, { type: 'square', vol: 0.11 })
    })
  }
  at(14, () => score.riser(4.5))
  at(18.5, () => {
    step.value = 'lost'
    signal.value = 0
    talking = false
    spoken.value = ''
    impact()
    score.radio(1.6, 0.4)
    score.tone(86, 1.4, { type: 'sine', vol: 0.08 })
  })
  at(20.5, next)
})
</script>

<template>
  <div class="anomaly-scene radio" :class="[`is-${step}`, { weak: signal < 0.5 }]" :style="{ '--noise': 1 - signal }">
    <div class="set">
      <header class="bar">
        <span class="led" aria-hidden="true" />
        <span>{{ t('components.anomaly.Reveal.radio.from') }}</span>
        <b>{{ frequency.toFixed(1) }} MHz</b>
      </header>
      <div class="screen">
        <div class="face" aria-hidden="true">
          <template v-if="step === 'line1' || step === 'line2'">
            <CharacterImage id="prof-merdant" alt="" class="main" />
            <CharacterImage id="prof-merdant" alt="" class="ghost" data-motion-only />
          </template>
        </div>
        <div class="wave" aria-hidden="true">
          <i v-for="(h, i) in bars" :key="i" :style="{ transform: `scaleY(${h})` }" />
        </div>
        <p class="sr-only" aria-live="polite">
          {{ spoken }}
        </p>
        <p v-if="step === 'tuning'" class="text searching">
          {{ t('components.anomaly.Reveal.radio.tuning') }}<i>…</i>
        </p>
        <p v-else-if="step === 'lost'" class="text dead">
          {{ t('components.anomaly.Reveal.radio.lost') }}
        </p>
        <p v-else class="text" :data-text="shown" aria-hidden="true">
          {{ shown }}<i class="caret" />
        </p>
        <canvas ref="snow" class="snow" width="160" height="110" aria-hidden="true" />
        <i class="lines" aria-hidden="true" />
        <i class="sweep" data-motion-only aria-hidden="true" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.set {
  width: min(94cqw, 166cqmin);
  border: 3px solid var(--green);
  border-radius: 14px;
  overflow: hidden;
  background: #04110c;
  color: #8dffd2;
  font-family: var(--mono);
  text-align: left;
}
.is-line2 .set,
.is-lost .set {
  border-color: var(--pink);
}
.bar {
  display: flex;
  align-items: center;
  gap: 1.4cqmin;
  padding: 1.6cqmin 2.4cqmin;
  border-bottom: 3px solid currentColor;
  font-weight: 700;
  font-size: max(12px, 2.4cqmin);
  text-transform: uppercase;
}
.bar b {
  margin-left: auto;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.led {
  flex: none;
  width: 1.1em;
  height: 1.1em;
  border-radius: 50%;
  background: var(--pink);
  animation: blink 0.625s steps(2) infinite;
}
.screen {
  position: relative;
  display: grid;
  grid-template-columns: 44cqmin 1fr;
  grid-template-rows: auto 1fr;
  gap: 2cqmin 3cqmin;
  min-height: 62cqmin;
  padding: 3cqmin;
}
.face {
  position: relative;
  grid-row: span 2;
  width: 44cqmin;
  height: 56cqmin;
  overflow: hidden;
}
.face > * {
  position: absolute;
  inset: 0;
}
.face :deep(img) {
  filter: grayscale(1) sepia(1) hue-rotate(95deg) saturate(3) contrast(1.3);
}
.face .main {
  animation: tear 1.9s steps(1) infinite;
}
.face .ghost {
  mix-blend-mode: screen;
  opacity: 0.6;
  animation: ghost 0.23s steps(2) infinite;
}
.is-line2 .face :deep(img) {
  filter: grayscale(1) sepia(1) hue-rotate(290deg) saturate(4) contrast(1.3);
}
.wave {
  display: flex;
  align-items: center;
  gap: 2px;
  height: 9cqmin;
}
.wave i {
  flex: 1;
  height: 100%;
  background: currentColor;
}
.text {
  position: relative;
  min-height: 6.6em;
  font-weight: 700;
  font-size: clamp(17px, 5cqmin, 54px);
  line-height: 1.32;
  overflow-wrap: anywhere;
}
/* Deux copies décalées, rouge et bleue, qui sautent par bandes. */
.text[data-text]::before,
.text[data-text]::after {
  content: attr(data-text);
  position: absolute;
  inset: 0;
  opacity: 0.75;
}
.text[data-text]::before {
  color: var(--pink);
  animation: slice 0.9s steps(1) infinite;
}
.text[data-text]::after {
  color: #35d0ff;
  animation: slice 0.7s steps(1) infinite reverse;
}
.is-line2 .text {
  color: #ffc4d8;
}
.caret {
  display: inline-block;
  width: 0.6em;
  height: 1em;
  margin-left: 0.1em;
  vertical-align: -0.12em;
  background: currentColor;
  animation: blink 0.4s steps(2) infinite;
}
.searching i {
  font-style: normal;
  animation: blink 0.4s steps(2) infinite;
}
.dead {
  position: absolute;
  z-index: 4;
  inset: 0;
  display: grid;
  place-items: center;
  min-height: 0;
  font-size: 11cqmin;
  color: #fff;
  text-shadow:
    0.7cqmin 0 var(--pink),
    -0.7cqmin 0 #35d0ff;
  animation: jitter 0.14s steps(2) infinite;
}
.snow {
  position: absolute;
  inset: 0;
  z-index: 2;
  width: 100%;
  height: 100%;
  image-rendering: pixelated;
  opacity: calc(var(--noise) * 0.55);
  mix-blend-mode: screen;
  pointer-events: none;
}
.lines {
  position: absolute;
  inset: 0;
  z-index: 3;
  background: repeating-linear-gradient(#0000 0 3px, #0006 3px 5px);
  pointer-events: none;
}
.sweep {
  position: absolute;
  inset: 0 0 auto;
  z-index: 3;
  height: 16%;
  background: linear-gradient(transparent, #ffffff1f, transparent);
  animation: sweep 2.2s linear infinite;
  pointer-events: none;
}
.weak .screen {
  animation: jitter 0.2s steps(2) infinite;
}
@container (orientation: portrait) {
  .screen {
    grid-template-columns: 1fr;
    grid-template-rows: none;
    justify-items: stretch;
  }
  .face {
    grid-row: auto;
    width: 56cqmin;
    height: 56cqmin;
    margin: 0 auto;
  }
  .text {
    font-size: clamp(18px, 5cqmin, 38px);
  }
  .dead {
    font-size: 12cqmin;
  }
}
@keyframes blink {
  50% {
    opacity: 0;
  }
}
@keyframes jitter {
  50% {
    transform: translate(0.8cqmin, -0.4cqmin) skewX(1.5deg);
  }
}
@keyframes sweep {
  from {
    transform: translateY(-100%);
  }
  to {
    transform: translateY(720%);
  }
}
@keyframes tear {
  0%,
  100% {
    transform: none;
    clip-path: none;
  }
  44% {
    transform: translateX(2.4cqmin);
    clip-path: inset(20% 0 55% 0);
  }
  48% {
    transform: translateX(-2cqmin);
    clip-path: inset(50% 0 10% 0);
  }
  52% {
    transform: none;
    clip-path: none;
  }
}
@keyframes ghost {
  from {
    transform: translateX(-1.4cqmin);
  }
  to {
    transform: translateX(1.4cqmin);
  }
}
@keyframes slice {
  0%,
  100% {
    transform: translateX(0.4cqmin);
    clip-path: inset(0 0 82% 0);
  }
  25% {
    transform: translateX(-0.9cqmin);
    clip-path: inset(38% 0 44% 0);
  }
  50% {
    transform: translateX(0.6cqmin);
    clip-path: inset(66% 0 12% 0);
  }
  75% {
    transform: translateX(-0.4cqmin);
    clip-path: inset(14% 0 70% 0);
  }
}
</style>
