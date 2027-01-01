<script setup lang="ts">
import FinaleFrame from '../finale/Frame.vue'

/** Un tableau de l'arrivée sur l'île : son décor, ses acteurs, sa réplique. */
const props = defineProps<{ scene: 'sea' | 'shore' | 'guard' | 'mon' | 'villages' | 'title' }>()

const k = 'components.villageF.Landing'
const { t } = useI18n()
const { score, shake, at, speak, crew, heroName, landscape } = useAnomalyScene()

const hero = computed(() => crew.value[0])
const speaker = computed(() => ['guard', 'mon', 'villages'].includes(props.scene)
  ? 'Ondejeune'
  : props.scene === 'title'
    ? 'Caillou'
    : undefined)
const line = computed(() => t(`${k}.${props.scene}.text`, { name: heroName.value }))
const TOWNS = [
  {
    id: 'paume',
    x: 56,
    y: 26,
  },
  {
    id: 'boule',
    x: 184,
    y: 42,
  },
] as const
const STAMPS = ['fascist', 'tourist', 'inspector'] as const

onMounted(() => {
  if (props.scene === 'sea') {
    // Coups de rame, puis une mouette.
    for (let beat = 1; beat < 8; beat += 2) at(beat, () => score.kick(0.3))
    at(3, () => score.tone(88, 0.5, {
      type: 'triangle',
      vol: 0.08,
      to: 76,
      wet: 0.5,
    }))
  }
  else if (props.scene === 'shore') {
    // Les palettes tombent en place, la dernière se reprend à deux fois.
    for (const beat of [0.4, 0.8, 1.2, 3]) at(beat, () => score.kick(0.7))
    at(3, shake)
  }
  else if (props.scene === 'guard') {
    shake()
    score.snare(0.4)
    at(0.6, () => speak(line.value, 2.8, 70))
    for (const beat of [1.6, 2.4, 3.2]) at(beat, () => score.snare(0.3))
  }
  else if (props.scene === 'mon') {
    at(1.2, () => score.kick(0.3))
    at(2.4, () => {
      score.clap(0.4)
      speak(line.value, 2.6, 70)
    })
  }
  else if (props.scene === 'villages') {
    at(0.5, () => speak(line.value, 3, 70))
  }
  else {
    at(1, () => score.chant(55, 0.5, 0.2, 'hey'))
    at(2.5, () => speak(line.value, 2.6, 52))
  }
})
</script>

<template>
  <FinaleFrame :speaker="speaker" class="landing-scene" :class="`scene-${scene}`">
    <template #backdrop>
      <VillageFLandingBackdrop :scene="scene" :wide="landscape" />
    </template>

    <template #top>
      <p class="anomaly-kicker tag-kicker">
        {{ t(`${k}.${scene}.kicker`, { name: heroName }) }}
      </p>
    </template>

    <!-- La traversée : ton Shlagémon trône, la barque fait le reste. -->
    <div v-if="scene === 'sea'" class="cast cast--sea">
      <div class="boat">
        <ShlagemonImage v-if="hero" :id="hero.id" :shiny="hero.shiny" :ultra="hero.ultra" class="rider" />
        <svg viewBox="0 0 200 60" aria-hidden="true">
          <path d="M8 8h184l-30 46H40z" fill="#8a5a2b" stroke="#000" stroke-width="4" stroke-linejoin="round" />
          <path d="M16 20h168M24 34h152" stroke="#5e3b18" stroke-width="3" />
          <g class="oar">
            <path d="M118 8l56 48" stroke="#000" stroke-width="12" stroke-linecap="round" />
            <path d="M118 8l56 48" stroke="#d9b98a" stroke-width="7" stroke-linecap="round" />
            <path d="M166 42l26 18-12 14-24-20z" fill="#d9b98a" stroke="#000" stroke-width="3" stroke-linejoin="round" />
          </g>
        </svg>
      </div>
      <!-- la vague passe devant la coque : la barque est dans l'eau -->
      <svg class="front" viewBox="0 0 400 60" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
        <path class="swell" d="M-80 14q20-14 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0V400H-80z" fill="#16324f" stroke="#9cc9e6" stroke-width="4" />
        <path d="M-100 68q20-9 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0" fill="none" stroke="#2c5780" stroke-width="3" />
        <path d="M-80 124q20-9 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0" fill="none" stroke="#2c5780" stroke-width="3" />
      </svg>
    </div>

    <div v-else-if="scene === 'shore'" class="cast">
      <svg class="barricade" viewBox="0 0 320 200" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
        <g stroke="#000" stroke-width="3">
          <path class="pallet" style="--d: 0.25s" d="M8 140h120v18H8zm0 28h120v18H8zm14-36h16v66H22zm76 0h16v66H98z" fill="#a8743f" />
          <path class="pallet" style="--d: 0.5s" d="M196 148h116v18H196zm0 26h116v18H196zm12-36h16v58h-16zm74 0h16v58h-16z" fill="#8a5a2b" />
          <g class="sign" style="--d: 0.75s">
            <path d="M156 196V92h10v104z" fill="#8a5a2b" />
            <path d="M104 44h112l26 26-26 26H104z" fill="#f4f1ea" />
          </g>
          <path class="pot" d="M128 160h66q0 36-33 36t-33-36z" fill="#3f4652" />
        </g>
        <text class="sign" style="--d: 0.75s" x="166" y="78" text-anchor="middle">{{ t(`${k}.sign`) }}</text>
        <path class="steam" d="M148 150q-10-14 0-26t0-24m26 50q10-14 0-24" fill="none" stroke="#f4f1ea" stroke-width="4" stroke-linecap="round" />
      </svg>
    </div>

    <div v-else-if="scene === 'guard' || scene === 'mon'" class="cast cast--duo" :class="{ 'cast--two': scene === 'mon' }">
      <div class="ondejeune" :class="{ 'ondejeune--in': scene === 'guard' }">
        <CharacterImage id="ondejeune" alt="Ondejeune" />
        <svg class="ladle" :class="{ 'ladle--down': scene === 'mon' }" viewBox="0 0 100 100" aria-hidden="true">
          <path d="M14 92L66 34" stroke="#000" stroke-width="12" stroke-linecap="round" />
          <path d="M14 92L66 34" stroke="#c6ccd4" stroke-width="6.5" stroke-linecap="round" />
          <path d="M54 24q-4 26 16 30t30-16z" fill="#c6ccd4" stroke="#000" stroke-width="3.5" stroke-linejoin="round" />
          <ellipse cx="77" cy="30" rx="24" ry="8" transform="rotate(17 77 30)" fill="#8f97a3" stroke="#000" stroke-width="3.5" />
        </svg>
      </div>
      <!-- Il tend sa tartine : c'est son passeport. -->
      <div v-if="scene === 'mon' && hero" class="guest anomaly-pop">
        <ShlagemonImage :id="hero.id" :shiny="hero.shiny" :ultra="hero.ultra" class="h-full w-full" />
        <svg class="toast" viewBox="0 0 90 60" aria-hidden="true">
          <g stroke="#000" stroke-width="3.5" stroke-linejoin="round">
            <path d="M8 30q-4-20 22-20h36q22 0 16 20v16q0 8-8 8H16q-8 0-8-8z" fill="#c98a43" />
            <path d="M16 30q0-12 16-12h32q14 0 11 14v10H16z" fill="#f7dfae" stroke="none" />
            <path d="M20 30q10-10 22-6t26 2q6 8-4 12t-20 2-20 2-4-12z" fill="#c2102c" stroke-width="2.5" />
          </g>
        </svg>
      </div>
      <div v-if="scene === 'guard'" class="stamps">
        <b v-for="(s, i) in STAMPS" :key="s" class="stamp anomaly-heavy anomaly-slam" :style="{ animationDelay: `${1 + i * 0.5}s` }">
          {{ t(`${k}.stamps.${s}`) }}
        </b>
      </div>
      <b v-else class="stamp stamp--ok anomaly-heavy anomaly-slam" style="animation-delay: 1.5s">
        {{ t(`${k}.stamps.ok`) }}
      </b>
    </div>

    <!-- La carte sur la table : le QG, la mer, et les deux villages tenus. -->
    <div v-else-if="scene === 'villages'" class="cast cast--towns">
      <svg class="chart" viewBox="0 0 300 260" aria-hidden="true">
        <path d="M10 22l70-10 74 12 68-12 68 10v212l-68 10-68-12-74 12-70-10z" fill="#f6ead0" stroke="#000" stroke-width="4" stroke-linejoin="round" />
        <path d="M80 12v226M154 24v206M222 12v226" stroke="#d8c590" stroke-width="3" />
        <path d="M98 196q-8-22 14-22t26 14 4 22-28 6-16-20zM232 50q16-6 20 8t-14 12-6-20z" fill="#c2102c" opacity="0.55" />
        <path class="route" pathLength="1" d="M52 158Q36 168 84 140" />
        <path class="route route--late" pathLength="1" d="M84 196Q170 224 220 156" />
        <g stroke="#000" stroke-width="3.5" stroke-linejoin="round">
          <path d="M24 204q4-20 32-20t34 20q-32 14-66 0z" fill="#93c465" />
          <path d="M52 196v-34M52 163h24l-6 8 6 8H52" fill="#6a4fb0" />
        </g>
        <text class="label" x="58" y="229" text-anchor="middle">{{ t(`${k}.hq`) }}</text>
        <g v-for="(town, i) in TOWNS" :key="town.id" class="town" :style="{ '--d': `${0.6 + i * 0.7}s` }">
          <g :transform="`translate(${town.x} ${town.y})`" stroke="#000" stroke-width="3">
            <path d="M8 84V56l16-12 16 12v28zm40 0V60l16-12 16 12v24z" fill="#3b3150" />
            <path d="M36 84l8-58m14 58l-8-58M39 62h16" fill="none" stroke-width="4" />
            <path d="M32 12h30v17H32z" fill="#5b4a2c" />
            <circle class="eye" cx="44" cy="21" r="4.5" fill="#ffd23f" />
            <path d="M28 12l19-11 19 11z" fill="#e1122f" />
          </g>
          <text class="label" :x="town.x + 44" :y="town.y + 104" text-anchor="middle">{{ t(`components.panel.VillageF.tab.${town.id}`) }}</text>
        </g>
      </svg>
      <CharacterImage id="ondejeune" alt="Ondejeune" class="town-guide" />
    </div>

    <div v-else class="cast cast--title">
      <p class="name anomaly-heavy anomaly-slam">
        {{ t(`${k}.name`) }}
      </p>
      <div class="allies">
        <div v-for="(id, i) in ['sachatte', 'caillou', 'ondejeune']" :key="id" class="ally anomaly-pop" :style="{ animationDelay: `${0.3 + i * 0.3}s` }">
          <CharacterImage :id="id" :alt="id" />
        </div>
      </div>
    </div>

    <template #caption>
      <AnomalyWords :text="line" :gap="0.11" />
    </template>
    <template #action>
      <slot />
    </template>
  </FinaleFrame>
</template>

<style scoped>
.tag-kicker {
  padding: 2px 10px;
  border-radius: 6px;
  background: #000;
}
.cast {
  position: relative;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  width: 100%;
  height: 100%;
  min-height: 0;
}
.boat {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: min(70cqw, 56cqh);
  animation: bob 1.8s ease-in-out infinite alternate;
}
.cast--sea {
  align-items: flex-end;
}
.cast--sea .boat {
  margin-bottom: -5.5cqh;
}
/* Debout, la vague monte plus haut sur la coque : la barque se relève d'autant. */
@media (orientation: portrait) {
  .cast--sea .boat {
    margin-bottom: 1.5cqh;
  }
}
/* toute la largeur de l'écran, devant la coque */
.front {
  position: absolute;
  bottom: -5cqh;
  left: 50%;
  width: 100cqw;
  height: 11cqh;
  overflow: visible;
  transform: translateX(-50%);
}
.boat svg {
  position: relative;
  width: 100%;
  overflow: visible;
}
.rider {
  width: 62%;
  aspect-ratio: 1;
  margin-bottom: -9%;
}
.oar {
  animation: row 1.25s ease-in-out infinite alternate;
  transform-origin: 120px 12px;
}
.barricade {
  width: 100%;
  height: 100%;
}
.barricade text {
  font:
    400 19px 'Shlag Poster',
    Impact,
    system-ui,
    sans-serif;
  fill: #e1122f;
}
.pallet,
.sign {
  animation: drop 0.35s cubic-bezier(0.4, 1.6, 0.6, 1) var(--d) both;
}
.steam {
  animation: steam 2s ease-in-out infinite alternate;
}
.cast--duo {
  gap: 2cqw;
}
.ondejeune {
  position: relative;
  /* la place des tampons, au-dessus de sa tête */
  height: 82%;
  width: min(62cqw, 46cqh);
}
.ondejeune--in {
  animation: surge 0.3s cubic-bezier(0.2, 1.5, 0.4, 1) both;
}
.cast--two .ondejeune {
  width: min(48cqw, 40cqh);
}
.ondejeune :deep(img),
.ally :deep(img),
.town-guide :deep(img) {
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: bottom;
}
/* le manche part de sa main droite */
.ladle {
  position: absolute;
  bottom: 8.7cqh;
  left: calc(50% + 1.8cqh);
  width: 16cqh;
  overflow: visible;
  animation: threaten 0.45s ease-in-out 6 alternate;
  transform-origin: 14% 92%;
}
.ladle--down {
  animation: none;
  transform: rotate(98deg);
}
.toast {
  position: absolute;
  bottom: 34%;
  left: -24%;
  width: 46%;
  animation: offer 0.4s cubic-bezier(0.3, 1.5, 0.5, 1) 0.8s both;
}
.guest {
  position: relative;
  width: min(38cqw, 30cqh);
  aspect-ratio: 1;
  filter: drop-shadow(4px 6px 0 rgb(0 0 0 / 0.45));
}
.stamps {
  position: absolute;
  top: 2%;
  right: 0;
  left: 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 1.5cqmin;
}
.stamp {
  padding: 0.3em 0.6em;
  border: 3px solid #e1122f;
  border-radius: 8px;
  background: #fbf9f4;
  color: #e1122f;
  font-size: clamp(14px, 4cqmin, 28px);
  text-transform: uppercase;
  rotate: -5deg;
}
.stamp--ok {
  position: absolute;
  top: 4%;
  border-color: #137a53;
  color: #137a53;
  rotate: 5deg;
}
.cast--towns {
  align-items: center;
}
.chart {
  height: 100%;
  max-width: 82%;
  rotate: -2deg;
}
.label {
  fill: #141218;
  font:
    400 17px 'Shlag Poster',
    Impact,
    sans-serif;
  text-transform: uppercase;
  paint-order: stroke;
  stroke: #f6ead0;
  stroke-width: 5px;
}
.route {
  fill: none;
  stroke: #e1122f;
  stroke-width: 6;
  stroke-linecap: round;
  stroke-dasharray: 0.06 0.05;
  animation: appear 0.3s ease-out 0.4s both;
}
.route--late {
  animation-delay: 1.1s;
}
.town {
  animation: plant 0.3s cubic-bezier(0.3, 1.5, 0.5, 1) var(--d) both;
}
.town-guide {
  flex: none;
  align-self: flex-end;
  width: min(30cqw, 26cqh);
  height: 74%;
  margin-left: -9cqw;
}
.eye {
  animation: watch 1.2s ease-in-out infinite alternate;
}
.cast--title {
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
}
.name {
  margin: 0;
  color: var(--yellow);
  font-size: clamp(34px, 13cqmin, 110px);
  text-shadow: 4px 4px 0 #000;
  text-transform: uppercase;
}
.allies {
  display: flex;
  flex: 1;
  justify-content: center;
  width: 100%;
  min-height: 0;
}
.ally {
  width: 32%;
  max-width: 34cqh;
  height: 100%;
}
.swell {
  animation: swell 2.5s linear infinite;
}
@keyframes offer {
  from {
    opacity: 0;
    transform: translateX(70%) rotate(20deg) scale(0.5);
  }
}
@keyframes plant {
  from {
    opacity: 0;
    transform: translateY(-18px);
  }
}
@keyframes appear {
  from {
    opacity: 0;
  }
}
@keyframes bob {
  to {
    transform: translateY(8px) rotate(2.5deg);
  }
}
@keyframes row {
  to {
    transform: rotate(18deg);
  }
}
@keyframes swell {
  to {
    transform: translateX(80px);
  }
}
@keyframes drop {
  from {
    transform: translateY(-120px);
    opacity: 0;
  }
}
@keyframes steam {
  to {
    transform: translateY(-8px);
    opacity: 0.35;
  }
}
@keyframes surge {
  from {
    transform: translateY(60%);
  }
}
@keyframes threaten {
  to {
    transform: rotate(-12deg);
  }
}
@keyframes watch {
  to {
    transform: translateX(8px);
  }
}
/* Paysage : la carte laisse la place à Ondejeune. */
@container (min-aspect-ratio: 1/1) {
  .town-guide {
    height: 90%;
    margin-left: 0;
  }
}
/* Sans animation, chaque tableau reste dans son état final. */
:global(html.reduce-motion .landing-scene *) {
  animation: none !important;
}
</style>
