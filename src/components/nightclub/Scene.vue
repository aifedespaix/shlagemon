<script setup lang="ts">
/** La piste : néons, boule à facettes, faisceaux, dalles et danseurs calés sur le tempo. */
const props = withDefaults(defineProps<{
  bpm: number
  hue: number
  /** Ambiance de la salle, 0 à 1 : plus de lumières et de gens quand ça monte. */
  hype?: number
  /** Fige la piste (jeu en pause). */
  paused?: boolean
  /** Le centre est pris par les couloirs : les danseurs se poussent sur les côtés. */
  split?: boolean
}>(), {
  hype: 0.45,
  paused: false,
  split: false,
})

const { t } = useI18n()
const dex = useShlagedexStore()

/** Le principal au centre, puis les plus forts de l'équipe. */
const dancers = computed(() => {
  const main = dex.activeShlagemon
  const others = [...dex.shlagemons]
    .filter(m => m.id !== main?.id)
    .sort((a, b) => b.lvl - a.lvl)
    .slice(0, 4)
  const [a, b, c, d] = others
  return [c, a, main, b, d].map((mon, slot) => mon
    ? { mon, slot }
    : null).filter(v => v !== null)
})

const beat = computed(() => `${60 / props.bpm}s`)
const tiles = Array.from({ length: 40 }, (_, i) => i)
const sparks = Array.from({ length: 14 }, (_, i) => i)
const beams = [0, 1, 2, 3]
</script>

<template>
  <div
    class="club-scene"
    :class="{ 'is-paused': props.paused, 'is-hot': props.hype > 0.75, 'is-warm': props.hype > 0.5, 'is-split': props.split }"
    :style="{ '--beat': beat, '--hue': props.hue }"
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
    <div class="booth">
      <div class="dj">
        <CharacterImage id="bouba" alt="" />
      </div>
      <div class="desk">
        <i class="deck" /><i class="eq" /><i class="eq" /><i class="eq" /><i class="eq" /><i class="eq" /><i class="deck" />
      </div>
    </div>
    <div class="floor">
      <i v-for="i in tiles" :key="i" class="tile" :style="{ '--d': (i * 5 + Math.floor(i / 8)) % 4, '--c': (i * 3) % 4 }" />
    </div>
    <div class="guest guest-left">
      <CharacterImage id="caillou" alt="" />
    </div>
    <div class="guest guest-right">
      <CharacterImage id="monique-cerisier" alt="" />
    </div>
    <div class="dancers">
      <div v-for="d in dancers" :key="d.mon.id" class="dancer" :class="`slot-${d.slot}`">
        <ShlagemonImage :id="d.mon.base.id" alt="" :shiny="d.mon.isShiny" :widths="[512]" />
        <i class="shadow" />
      </div>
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
  background:
    radial-gradient(120% 70% at 50% 0%, hsl(var(--hue) 70% 22%) 0%, transparent 70%),
    linear-gradient(#0b0616, #150a26 60%, #07040f);
}
.club-scene i {
  display: block;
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
    transform: rotate(-28deg);
  }
  to {
    transform: rotate(28deg);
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
.booth {
  position: absolute;
  right: 3%;
  bottom: 40%;
  width: 30cqmin;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.dj {
  width: 62%;
  height: 22cqmin;
  animation: nod var(--beat) ease-in-out infinite;
}
.desk {
  width: 100%;
  height: 7cqmin;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  gap: 3%;
  padding: 0.3rem;
  border-radius: 0.3rem;
  background: #1d1233;
  border-top: 2px solid hsl(var(--hue) 100% 65%);
}
.deck {
  align-self: center;
  width: 20%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: radial-gradient(circle, hsl(var(--hue) 100% 65%) 0 18%, #000 22% 60%, #444 64%);
}
.eq {
  width: 6%;
  height: 90%;
  background: hsl(calc(var(--hue) + 120) 100% 60%);
  transform-origin: bottom;
  animation: eq var(--beat) ease-out infinite;
}
.eq:nth-child(3) {
  animation-delay: calc(var(--beat) / -4);
}
.eq:nth-child(4) {
  animation-delay: calc(var(--beat) / -2);
}
.eq:nth-child(5) {
  animation-delay: calc(var(--beat) / -1.3);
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
  animation: var(--move) calc(var(--beat) * var(--len, 2)) ease-in-out infinite;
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
  --x: 14%;
  --b: 34%;
  --w: 22cqmin;
  --move: sway;
}
.slot-1 {
  --x: 28%;
  --b: 12%;
  --w: 28cqmin;
  --move: hop;
  --len: 1;
}
.slot-2 {
  --x: 50%;
  --b: 18%;
  --w: 38cqmin;
  --move: groove;
  --len: 8;
  z-index: 2;
}
.slot-3 {
  --x: 73%;
  --b: 10%;
  --w: 28cqmin;
  --move: twist;
  --len: 4;
}
.slot-4 {
  --x: 87%;
  --b: 30%;
  --w: 22cqmin;
  --move: hop;
  animation-delay: calc(var(--beat) / -2);
}
.guest {
  position: absolute;
  bottom: 24%;
  width: 19cqmin;
  height: 26cqmin;
  transform-origin: 50% 100%;
  opacity: 0.85;
  animation: sway calc(var(--beat) * 2) ease-in-out infinite;
}
.guest-left {
  left: 1%;
}
.guest-right {
  right: 26%;
  bottom: 38%;
  width: 14cqmin;
  height: 20cqmin;
  animation: hop var(--beat) ease-in-out infinite;
}
@keyframes hop {
  0%,
  100% {
    transform: translateY(0) scale(1.07, 0.9);
  }
  45% {
    transform: translateY(-16%) scale(0.95, 1.06);
  }
}
@keyframes sway {
  0%,
  100% {
    transform: rotate(-11deg);
  }
  25%,
  75% {
    transform: rotate(0deg) scaleY(0.93);
  }
  50% {
    transform: rotate(11deg);
  }
}
@keyframes twist {
  0%,
  100% {
    transform: scaleX(1);
  }
  20% {
    transform: translateY(-10%) scaleX(1);
  }
  45% {
    transform: translateY(-14%) scaleX(-1);
  }
  70% {
    transform: scaleX(-1) scaleY(0.9);
  }
}
.is-split .slot-0 {
  --x: 7%;
}
.is-split .slot-1 {
  --x: 22%;
  --b: 30%;
}
.is-split .slot-2 {
  --x: 13%;
  --b: 6%;
  --w: 32cqmin;
}
.is-split .slot-3 {
  --x: 85%;
  --b: 8%;
}
.is-split .slot-4 {
  --x: 93%;
}
/* Le principal enchaîne tout : rebonds, glissade, volte-face, saut tourné. */
@keyframes groove {
  0% {
    transform: translate(0, 0) scale(1.06, 0.92);
  }
  6% {
    transform: translate(0, -12%);
  }
  12.5% {
    transform: translate(0, 0) scale(1.06, 0.92);
  }
  19% {
    transform: translate(0, -12%);
  }
  25% {
    transform: translate(-28%, 0) rotate(-12deg);
  }
  37% {
    transform: translate(28%, 0) rotate(12deg);
  }
  50% {
    transform: translate(0, 0) scaleX(1);
  }
  56% {
    transform: translate(0, -8%) scaleX(-1);
  }
  68% {
    transform: translate(0, 0) scaleX(-1) scaleY(0.9);
  }
  75% {
    transform: translate(0, 0) rotate(0deg);
  }
  84% {
    transform: translate(0, -30%) rotate(180deg);
  }
  92% {
    transform: translate(0, -6%) rotate(360deg);
  }
  100% {
    transform: translate(0, 0) rotate(360deg) scale(1.06, 0.92);
  }
}
</style>
