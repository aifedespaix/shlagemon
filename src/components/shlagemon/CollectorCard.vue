<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import type { TypeName } from '~/type/shlagemonType'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { hasShiny } from '~/utils/shiny'

/**
 * La « carte à collectionner » d'un Shlagémon : recto (image, nom, description
 * défilante) et dos. Elle prend la taille de son parent. En `compact` (mains du
 * duel d'appeau), la description laisse la place à l'image et le toucher est
 * confié au parent.
 */
const props = defineProps<{ mon: DexShlagemon, compact?: boolean, showLevel?: boolean }>()
const emit = defineEmits<{ (e: 'press'): void }>()
const flipped = defineModel<boolean>('flipped', { default: false })

const { t } = useI18n()
const audio = useAudioStore()
const reduced = useReducedMotion()
const cosmetics = useCosmeticsStore()

const card = ref<HTMLElement | null>(null)

/** La carte se soulève, pivote, dépasse un peu puis se pose. */
watch(flipped, (value) => {
  audio.playSynthSfx('cardFlip')
  if (reduced.value)
    return
  const from = value ? 0 : 180
  const to = value ? 180 : 0
  card.value?.getAnimations?.().forEach(animation => animation.cancel())
  card.value?.animate?.([
    { transform: `rotateY(${from}deg) scale(1)` },
    { transform: `rotateY(${(from + to) / 2}deg) scale(1.1)`, offset: 0.45 },
    { transform: `rotateY(${to + (value
      ? 9
      : -9)}deg) scale(1.01)`, offset: 0.82 },
    { transform: `rotateY(${to}deg) scale(1)` },
  ], { duration: 750, easing: 'cubic-bezier(.35,.05,.3,1)' })
})

function touch() {
  if (props.compact)
    emit('press')
  else
    flipped.value = !flipped.value
}

const legendary = computed(() => props.mon.base.speciality === 'legendary')
const color = computed(() => props.mon.base.types[0]?.color ?? '#A8A878')
const typeNames = computed(() => props.mon.base.types.map(type => t(type.name)).join(' / '))

function unique(ids: TypeName[]) {
  return [
    ...new Set(ids),
  ]
}
const weak = computed(() => unique(props.mon.base.types.flatMap(type => type.weakness)))
const resist = computed(() => unique(props.mon.base.types.flatMap(type => type.resistance))
  .filter(id => !weak.value.includes(id)))
const matchups = computed(() => [
  {
    key: 'weak',
    types: weak.value.slice(0, 4),
  },
  {
    key: 'resist',
    types: resist.value.slice(0, 4),
  },
])

/** Description puis lignes d'histoire déjà débloquées ; `*mot*` met en valeur. */
const paragraphs = computed(() => {
  const lore = [
    { key: 'l50', unlocked: props.mon.lvl >= 50 },
    { key: 'l100', unlocked: props.mon.lvl >= 100 },
    {
      key: 'shiny',
      unlocked: hasShiny(props.mon),
    },
  ].filter(line => line.unlocked).map(line => t(`data.dexLore.${props.mon.base.id}.${line.key}`))
  return [
    ...t(props.mon.base.description).split('\n'),
    ...lore,
  ]
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => line.split('*').map((text, i) => ({ text, strong: i % 2 === 1 })))
})

const desc = ref<HTMLElement | null>(null)
const { arrivedState, measure } = useScroll(desc)
/** Le fondu en bas du texte disparaît quand il n'y a plus rien à faire défiler. */
watch(desc, el => el && nextTick(measure))
</script>

<template>
  <div class="frame" :class="{ 'is-compact': props.compact }">
    <div ref="card" class="card" :class="{ 'is-flipped': flipped }">
      <!-- Recto -->
      <article class="face front" :class="{ 'is-legendary': legendary }" :style="{ '--c': color }" :inert="flipped" @click="touch">
        <div class="paper">
          <span class="tape" aria-hidden="true" />
          <header class="head">
            <h2 class="name">
              {{ t(mon.base.name) }}
            </h2>
            <span v-if="!props.compact" class="lvl">{{ t('components.shlagemon.CollectorCard.level', { n: mon.lvl }) }}</span>
            <span class="hp"><small>{{ t('components.shlagemon.CollectorCard.hp') }}</small><UiNum :value="mon.hp" /></span>
          </header>
          <button type="button" class="art" :aria-label="t('components.shlagemon.CollectorCard.flip')">
            <span class="rays" aria-hidden="true" />
            <span class="floor" aria-hidden="true" />
            <ShlagemonImage :id="mon.base.id" :alt="t(mon.base.name)" :shiny="mon.isShiny" :ultra="mon.isUltra" class="sprite" />
            <span v-if="!props.compact" class="stamp">{{ legendary ? t('components.shlagemon.CollectorCard.legendary') : t('components.shlagemon.CollectorCard.rarity', { n: mon.rarity }) }}</span>
            <span v-if="props.compact && props.showLevel" class="lvl-chip">{{ t('components.shlagemon.CollectorCard.level', { n: mon.lvl }) }}</span>
          </button>
          <div class="types">
            <ShlagemonTypeIcon v-for="type in mon.base.types" :key="type.id" :value="type" />
          </div>
          <p v-if="!props.compact" class="strip">
            {{ t('components.shlagemon.CollectorCard.kind', { types: typeNames }) }}
          </p>
          <div
            v-if="!props.compact"
            ref="desc"
            class="desc tiny-scrollbar"
            :class="{ 'is-end': arrivedState.bottom }"
            tabindex="0"
            :aria-label="t('components.shlagemon.CollectorCard.description')"
            @click.stop
          >
            <p v-for="(parts, i) in paragraphs" :key="i">
              <component :is="part.strong ? 'em' : 'span'" v-for="(part, j) in parts" :key="j">
                {{ part.text }}
              </component>
            </p>
          </div>
          <footer v-if="!props.compact" class="foot">
            <span v-for="row in matchups" :key="row.key" class="matchup">
              {{ t(`components.shlagemon.CollectorCard.${row.key}`) }}
              <ShlagemonTypeIcon v-for="id in row.types" :key="id" :value="shlagemonTypes[id]" />
            </span>
          </footer>
        </div>
        <span v-if="legendary" class="holo" aria-hidden="true" />
      </article>

      <!-- Dos : la Shlagéball, la meute en filigrane et le logo -->
      <button type="button" class="face back" :inert="!flipped" :aria-label="t('components.shlagemon.CollectorCard.front')" @click="touch">
        <span class="felt" :class="`felt-${cosmetics.cardBack}`">
          <span class="low" />
          <span class="pack" />
          <span class="band" />
          <span class="knob" />
          <img class="logo" src="/logo.webp" alt="Shlagémon">
        </span>
      </button>
    </div>
  </div>
</template>

<style scoped>
@font-face {
  font-family: 'Shlag Card';
  src: url('/card/lilita-one.woff2') format('woff2');
  font-display: swap;
}
@font-face {
  font-family: 'Shlag Marker';
  src: url('/card/permanent-marker.woff2') format('woff2');
  font-display: swap;
}

.frame {
  container-type: inline-size;
  width: min(100cqw, calc(100cqh * 5 / 7));
  height: min(100cqh, 172cqw);
  transform-style: preserve-3d;
}
.card {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
}
.card.is-flipped {
  transform: rotateY(180deg);
}
.face {
  position: absolute;
  inset: 0;
  width: 100%;
  overflow: hidden;
  border-radius: 5.5cqw;
  padding: 3cqw;
  cursor: pointer;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}
.face[inert] {
  pointer-events: none;
}

/* Recto : carton de sous-bock */
.front {
  background: var(--c);
  color: #2b2318;
}
.front.is-legendary {
  background: linear-gradient(135deg, #8a6a12, #ffe489 28%, #b8891a 52%, #fff0ad 74%, #9a7414);
}
.paper {
  position: relative;
  display: flex;
  height: 100%;
  flex-direction: column;
  gap: 2.4cqw;
  overflow: hidden;
  border-radius: 3.2cqw;
  background: #f1e7cd;
  padding: 3cqw;
}
.paper::before {
  content: '';
  position: absolute;
  right: -11cqw;
  bottom: 19cqw;
  width: 34cqw;
  height: 34cqw;
  border: 1.8cqw solid #8a5a1f2e;
  border-radius: 50%;
  box-shadow: 0 0 0 0.6cqw #8a5a1f14;
  pointer-events: none;
}
.tape {
  position: absolute;
  z-index: 2;
  top: 1cqw;
  left: -6cqw;
  width: 19cqw;
  height: 6cqw;
  transform: rotate(-38deg);
  background: #d9c88a99;
  pointer-events: none;
}
.head {
  display: flex;
  align-items: baseline;
  gap: 2cqw;
  white-space: nowrap;
}
.name {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  padding-bottom: 0.5cqw;
  font:
    400 8.4cqw/1 'Shlag Card',
    system-ui,
    sans-serif;
  text-overflow: ellipsis;
}
.lvl {
  font-size: 3.5cqw;
  font-weight: 800;
  opacity: 0.65;
}
.hp {
  color: #b3261e;
  font:
    400 6.4cqw/1 'Shlag Card',
    system-ui,
    sans-serif;
}
.hp small {
  margin-right: 0.6cqw;
  font-size: 3.4cqw;
}
.art {
  position: relative;
  display: grid;
  width: 100%;
  height: 76cqw;
  flex: none;
  place-items: center;
  border: 1cqw solid #2b2318;
  border-radius: 2.6cqw;
  background: var(--c);
}
.rays {
  position: absolute;
  inset: 0;
  border-radius: 1.6cqw;
  background: repeating-conic-gradient(from 8deg at 50% 62%, #ffffff2e 0 9deg, transparent 9deg 22deg);
}
.floor {
  position: absolute;
  bottom: 6%;
  width: 62%;
  height: 8%;
  border-radius: 50%;
  background: #0000002e;
}
.art .sprite {
  position: relative;
  width: 96%;
  height: 96%;
  max-width: none;
}
.stamp {
  position: absolute;
  z-index: 1;
  right: -1cqw;
  bottom: -2.6cqw;
  transform: rotate(-7deg);
  border: 0.7cqw solid #b3261e;
  border-radius: 1.4cqw;
  background: #f1e7cd;
  padding: 0.6cqw 2cqw;
  color: #b3261e;
  font:
    3.7cqw 'Shlag Marker',
    cursive;
}
.lvl-chip {
  position: absolute;
  z-index: 1;
  bottom: 0;
  left: 0;
  border-radius: 0 6cqw 0 1cqw;
  background: #2b2318;
  padding: 1cqw 4cqw;
  color: #f1e7cd;
  font-size: max(9px, 11cqw);
  font-weight: 800;
  line-height: 1.3;
}
.types {
  position: absolute;
  z-index: 1;
  display: flex;
  gap: 1.4cqw;
  margin: calc(8.4cqw + 6.4cqw) 0 0 2.6cqw;
}
.strip {
  padding-top: 0.6cqw;
  font-size: 3.1cqw;
  font-weight: 800;
  letter-spacing: 0.06em;
  opacity: 0.6;
  text-transform: uppercase;
}
.desc {
  position: relative;
  min-height: 0;
  flex: 1;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 0 1.6cqw 6cqw 0;
  cursor: auto;
  font-size: max(12px, 3.75cqw);
  line-height: 1.45;
  -webkit-mask: linear-gradient(#000 78%, transparent);
  mask: linear-gradient(#000 78%, transparent);
}
.desc.is-end {
  -webkit-mask: none;
  mask: none;
}
.desc p + p {
  margin-top: 0.55em;
}
.desc em {
  color: #7a2d8f;
  font-style: normal;
  font-weight: 800;
}
.foot {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 1cqw 2cqw;
  border-top: 0.6cqw dashed #2b231855;
  padding-top: 2cqw;
  font-size: 3cqw;
  font-weight: 800;
}
.matchup {
  display: flex;
  align-items: center;
  gap: 1cqw;
}
.holo {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(
    115deg,
    transparent 20%,
    #ff5fa2 34%,
    #ffe66b 43%,
    #5fffd0 52%,
    #7a8bff 61%,
    transparent 76%
  );
  background-size: 260% 260%;
  mix-blend-mode: color-dodge;
  opacity: 0.34;
  pointer-events: none;
  animation: holo 5s ease-in-out infinite alternate;
}
@keyframes holo {
  from {
    background-position: 0 0;
  }
  to {
    background-position: 100% 100%;
  }
}

/* Dos */
.back {
  transform: rotateY(180deg);
  background: #17130f;
}
.felt {
  position: relative;
  display: block;
  height: 100%;
  overflow: hidden;
  border-radius: 3.2cqw;
  background: #a4562f;
}
.felt > * {
  position: absolute;
}
.low {
  top: 50%;
  right: 0;
  bottom: 0;
  left: 0;
  background: #e6d5ab;
}
.pack {
  inset: 0;
  background: url('/card/meute.webp') center / 66cqw auto;
  opacity: 0.2;
}
.band {
  top: 50%;
  right: 0;
  left: 0;
  height: 8cqw;
  margin-top: -4cqw;
  border-block: 1.6cqw solid #17130f;
  background: #3a342a;
}
.knob {
  top: 50%;
  left: 50%;
  width: 68cqw;
  height: 68cqw;
  margin: -34cqw;
  border: 2.4cqw solid #17130f;
  border-radius: 50%;
  background: #ecd690;
  box-shadow:
    inset 0 0 0 5cqw #3a342a,
    inset 0 0 0 7cqw #17130f;
}
.logo {
  top: 50%;
  left: 3%;
  width: 94%;
  transform: translateY(-50%) rotate(-8deg);
  filter: drop-shadow(0 1.6cqw 0 #17130f);
}

/* Dos gagnés dans les boîtes légendaires : mêmes formes, autres matières. */
.felt-or {
  background: linear-gradient(135deg, #8a6a12, #ffe489 28%, #b8891a 52%, #fff0ad 74%, #9a7414);
}
.felt-or .low {
  background: #17130f;
}
.felt-or .pack {
  opacity: 0.3;
}
.felt-or .knob {
  background: #ffe489;
  box-shadow:
    inset 0 0 0 5cqw #8a6a12,
    inset 0 0 0 7cqw #17130f;
}
.felt-fluo {
  background: #2a1250;
}
.felt-fluo .low {
  background: #111827;
}
.felt-fluo .pack {
  background: repeating-linear-gradient(
    115deg,
    transparent 0 7cqw,
    #39ff14 7cqw 8cqw,
    transparent 8cqw 15cqw,
    #ff2fb3 15cqw 16cqw
  );
  opacity: 0.55;
}
.felt-fluo .band {
  background: #39ff14;
}
.felt-fluo .knob {
  background: #ff2fb3;
  box-shadow:
    inset 0 0 0 5cqw #2a1250,
    inset 0 0 0 7cqw #39ff14;
}
.felt-carrelage {
  background: #dbe7e4;
}
.felt-carrelage .low {
  background: #9cc3bd;
}
.felt-carrelage .pack {
  background:
    repeating-linear-gradient(0deg, transparent 0 14cqw, #2b231866 14cqw 15cqw),
    repeating-linear-gradient(90deg, transparent 0 14cqw, #2b231866 14cqw 15cqw),
    radial-gradient(circle at 22% 78%, #7a5a1e 0 3cqw, transparent 9cqw),
    radial-gradient(circle at 80% 16%, #7a5a1e 0 2cqw, transparent 7cqw);
  opacity: 0.6;
}
.felt-carrelage .knob {
  background: #fff;
}
.felt-tapis {
  background: #14683f;
}
.felt-tapis .low {
  background: #0f5132;
}
.felt-tapis .pack {
  background:
    radial-gradient(circle at 50% 50%, transparent 0 44cqw, #f1e7cd 44cqw 45cqw, transparent 45cqw),
    repeating-conic-gradient(from 0deg at 50% 50%, #ffffff33 0 6deg, transparent 6deg 30deg);
  opacity: 0.7;
}
.felt-tapis .band {
  background: #b3261e;
}
.felt-tapis .knob {
  background: #f1e7cd;
  box-shadow:
    inset 0 0 0 5cqw #b3261e,
    inset 0 0 0 7cqw #17130f;
}
.felt-anomalie {
  background: #3b0a1e;
}
.felt-anomalie .low {
  background: #0b0b0f;
}
.felt-anomalie .pack {
  background: repeating-linear-gradient(
    0deg,
    transparent 0 3cqw,
    #ff2f6d 3cqw 3.6cqw,
    transparent 3.6cqw 11cqw,
    #22d3ee 11cqw 11.4cqw
  );
  opacity: 0.45;
}
.felt-anomalie .band {
  background: #ff2f6d;
}
.felt-anomalie .knob {
  background: #0b0b0f;
  box-shadow:
    inset 0 0 0 5cqw #ff2f6d,
    inset 0 0 0 7cqw #17130f;
}
.felt-anomalie .logo {
  filter: drop-shadow(1.2cqw 0 0 #22d3ee) drop-shadow(-1.2cqw 0 0 #ff2f6d);
}

/* Petite carte : le nom, l'image et les PV, lisibles à 60 px de large. */
.is-compact .face {
  border-radius: 9cqw;
  padding: 5cqw;
}
.is-compact .paper {
  border-radius: 5cqw;
  padding: 4cqw;
}
.is-compact .paper::before,
.is-compact .tape {
  display: none;
}
.is-compact .head {
  flex-direction: column;
  align-items: center;
  gap: 1cqw;
}
.is-compact .name {
  max-width: 100%;
  flex: none;
  font-size: 13.5cqw;
}
.is-compact .art {
  height: auto;
  min-height: 0;
  flex: 1;
  border-width: 2cqw;
}
.is-compact .hp {
  order: 3;
  font-size: 13cqw;
}
.is-compact .hp small {
  font-size: 9cqw;
}
.is-compact .types {
  margin: 30cqw 0 0 5cqw;
  gap: 2cqw;
  scale: 0.7;
  transform-origin: top left;
}
</style>
