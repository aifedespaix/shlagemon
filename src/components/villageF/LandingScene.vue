<script setup lang="ts">
import FinaleFrame from '../finale/Frame.vue'

/** Un tableau de l'arrivée sur l'île : son décor, ses acteurs, sa réplique. */
const props = defineProps<{ scene: 'sea' | 'shore' | 'guard' | 'mon' | 'villages' | 'title' }>()

const k = 'components.villageF.Landing'
const { t } = useI18n()
const { score, shake, at, speak, crew, heroName } = useAnomalyScene()

const hero = computed(() => crew.value[0])
const speaker = computed(() => ['guard', 'mon', 'villages'].includes(props.scene)
  ? 'Ondejeune'
  : props.scene === 'title'
    ? 'Caillou'
    : undefined)
const line = computed(() => t(`${k}.${props.scene}.text`, { name: heroName.value }))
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
      <svg class="backdrop" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <template v-if="scene === 'sea'">
          <rect width="400" height="300" fill="#151a3a" />
          <circle cx="300" cy="70" r="26" fill="#f4f1ea" />
          <circle v-for="n in 18" :key="n" :cx="(n * 97) % 400" :cy="(n * 41) % 130" r="1.4" fill="#f4f1ea" />
          <path d="M175 190q25-55 70-48 20-42 52-6 46 0 62 54z" fill="#1d2b2a" />
          <path d="M235 168h7v9h-7zm34-18h7v9h-7zm30 26h7v9h-7z" fill="#ffd23f" />
          <rect y="188" width="400" height="112" fill="#16324f" />
          <path class="swell swell--far" d="M-80 204q20-8 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0" fill="none" stroke="#3d6c93" stroke-width="3" />
          <path class="swell" d="M-80 240q20-10 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0" fill="none" stroke="#5b8fb9" stroke-width="4" />
        </template>
        <template v-else-if="scene === 'villages'">
          <rect width="400" height="300" fill="#e9dcb8" />
          <circle cx="320" cy="60" r="44" fill="#d8c590" />
          <path d="M0 210q100-50 200 0t200-10v100H0z" fill="#c8b279" />
          <path d="M70 232q70-60 130-10t130-30" fill="none" stroke="#7a5a2c" stroke-width="4" stroke-dasharray="10 9" />
        </template>
        <template v-else-if="scene === 'title'">
          <rect width="400" height="300" fill="#9d0b22" />
          <g class="rays" fill="#c2102c">
            <path v-for="n in 12" :key="n" d="M200 170L180-160h40z" :transform="`rotate(${n * 30} 200 170)`" />
          </g>
          <rect y="232" width="400" height="68" fill="#2c2438" />
        </template>
        <template v-else>
          <rect width="400" height="300" :fill="scene === 'shore' ? '#7fb4c9' : '#e9a15a'" />
          <path d="M0 190V128l40-28 40 28v30l30-44 50 44v32zm245 0v-70l50-38 50 38v20l30-18 25 18v50z" fill="#3b3150" />
          <path d="M30 140h18v18H30zm270-12h24v18h-24zm-170 22h16v16h-16z" fill="#ffd23f" />
          <path d="M0 88q100 24 200 4t200 8" fill="none" stroke="#2c2438" stroke-width="2" />
          <path class="linen" d="M70 101h22v28H70zm40 2h18v20h-18z" fill="#f4f1ea" />
          <path d="M330 100q16-10 26 0-10 10-26 0l-9-7v14z" fill="#c8d3da" />
          <rect y="188" width="400" height="112" fill="#6b5d50" />
          <path d="M20 215h16m70 30h22m100-24h14m90 40h20m-260 20h12" stroke="#8c7c6b" stroke-width="8" stroke-linecap="round" />
        </template>
      </svg>
    </template>

    <template #top>
      <p class="anomaly-kicker tag-kicker">
        {{ t(`${k}.${scene}.kicker`, { name: heroName }) }}
      </p>
    </template>

    <!-- La traversée : ton Shlagémon trône, la barque fait le reste. -->
    <div v-if="scene === 'sea'" class="cast">
      <div class="boat">
        <ShlagemonImage v-if="hero" :id="hero.id" :shiny="hero.shiny" :ultra="hero.ultra" class="rider" />
        <svg viewBox="0 0 200 60" aria-hidden="true">
          <path d="M8 8h184l-30 46H40z" fill="#8a5a2b" stroke="#000" stroke-width="4" />
          <path d="M16 20h168M24 34h152" stroke="#5e3b18" stroke-width="3" />
          <path class="oar" d="M120 12l66 44" stroke="#d9b98a" stroke-width="8" stroke-linecap="round" />
        </svg>
      </div>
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
          <path d="M16 92L70 30" stroke="#000" stroke-width="13" stroke-linecap="round" />
          <path d="M16 92L70 30" stroke="#c6ccd4" stroke-width="7" stroke-linecap="round" />
          <circle cx="76" cy="23" r="17" fill="#c6ccd4" stroke="#000" stroke-width="3" />
        </svg>
      </div>
      <ShlagemonImage v-if="scene === 'mon' && hero" :id="hero.id" :shiny="hero.shiny" :ultra="hero.ultra" class="guest anomaly-pop" />
      <div v-if="scene === 'guard'" class="stamps">
        <b v-for="(s, i) in STAMPS" :key="s" class="stamp anomaly-heavy anomaly-slam" :style="{ animationDelay: `${1 + i * 0.5}s` }">
          {{ t(`${k}.stamps.${s}`) }}
        </b>
      </div>
      <b v-else class="stamp stamp--ok anomaly-heavy anomaly-slam" style="animation-delay: 1.5s">
        {{ t(`${k}.stamps.ok`) }}
      </b>
    </div>

    <div v-else-if="scene === 'villages'" class="cast cast--towns">
      <div v-for="(town, i) in ['paume', 'boule']" :key="town" class="town anomaly-pop" :style="{ animationDelay: `${0.3 + i * 0.5}s` }">
        <svg viewBox="0 0 100 110" aria-hidden="true">
          <path d="M8 104V66l18-14 18 14v38zm44 0V72l20-16 20 16v32z" fill="#3b3150" stroke="#000" stroke-width="3" />
          <path d="M40 104l8-70m16 70l-8-70M43 80h18M45 60h14" stroke="#000" stroke-width="4" fill="none" />
          <path d="M36 20h32v18H36z" fill="#5b4a2c" stroke="#000" stroke-width="3" />
          <circle class="eye" cx="52" cy="29" r="5" fill="#ffd23f" />
          <path d="M32 20l20-12 20 12z" fill="#000" />
        </svg>
        <b class="anomaly-heavy">{{ t(`components.panel.VillageF.tab.${town}`) }}</b>
      </div>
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
.backdrop {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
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
.ladle {
  position: absolute;
  right: -14%;
  bottom: 30%;
  width: 52%;
  animation: threaten 0.45s ease-in-out infinite alternate;
  transform-origin: 16% 92%;
}
.ladle--down {
  animation: none;
  transform: rotate(68deg);
}
.guest {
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
  gap: 3cqw;
}
.town {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: min(30cqw, 30cqh);
  color: #141218;
  font-size: clamp(14px, 4cqmin, 28px);
}
.town svg {
  width: 100%;
}
.town-guide {
  align-self: flex-end;
  width: min(28cqw, 26cqh);
  height: 70%;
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
.swell--far {
  animation-duration: 5s;
}
.linen {
  animation: linen 2s ease-in-out infinite alternate;
}
.rays {
  animation: spin 40s linear infinite;
  transform-origin: 200px 170px;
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
@keyframes linen {
  to {
    transform: translateY(2px) skewX(3deg);
  }
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
@keyframes watch {
  to {
    transform: translateX(8px);
  }
}
/* Sans animation, chaque tableau reste dans son état final. */
:global(html.reduce-motion .landing-scene *) {
  animation: none !important;
}
</style>
