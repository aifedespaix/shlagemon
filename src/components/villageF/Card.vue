<script setup lang="ts">
import type { Line, Mark, Traveller } from '~/utils/villageF/douane'

/**
 * La carte d'identité, ou la fiche du Dex : même gabarit, mêmes places, pour
 * comparer la photo et la signature d'un coup d'œil. La mise en page suit la
 * place donnée par le parent, jamais l'écran.
 */
const props = defineProps<{
  traveller: Traveller
  say: (line: Line) => string
  /** Fiche du Dex au lieu de la carte : son type, déjà traduit. */
  dexType?: string
  verdict?: null | { refused: boolean }
}>()

const k = 'components.villageF.Douane'
const { t } = useI18n()
const isDex = computed(() => props.dexType !== undefined)
const marked = (mark: Mark) => !isDex.value && !!props.verdict && props.traveller.marks.includes(mark)

/** Le sceau : une étoile à `points` branches, parfois à l'envers. */
const star = computed(() => {
  const { flipped, points } = props.traveller.seal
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
  <div class="card" :class="{ 'card--dex': isDex }">
    <div class="band">
      <span v-if="isDex"><span class="i-mdi:book-open-variant" aria-hidden="true" /> Dex</span>
      <span v-else :class="{ mark: marked('head') }">{{ traveller.head }}</span>
      <span v-if="isDex" class="i-carbon:close" aria-hidden="true" />
      <svg v-else viewBox="0 0 30 30" role="img" :aria-label="t(`${k}.seal`)" :class="{ mark: marked('seal') }">
        <circle cx="15" cy="15" r="13" fill="none" stroke="#fff" stroke-width="2" />
        <polygon :points="star" fill="#fff" />
      </svg>
    </div>
    <div class="body">
      <div class="shot" :class="{ mark: marked('photo') }">
        <img
          :src="`/shlagemons/${traveller.mon.id}/${traveller.mon.id}.webp`"
          :alt="t(`${k}.photo`, { name: traveller.mon.name })"
          :style="isDex ? undefined : { transform: traveller.mirror ? 'scaleX(-1)' : '', filter: traveller.hue ? `hue-rotate(${traveller.hue}deg)` : '' }"
        >
      </div>
      <svg class="sig" viewBox="0 0 100 28" role="img" :aria-label="t(`${k}.signature`)" :class="{ mark: marked('sig') }">
        <path :d="isDex ? traveller.dexSignature : traveller.signature" />
      </svg>
      <dl>
        <div class="wide">
          <dt>{{ t(`${k}.name`) }}</dt>
          <dd class="who">
            {{ traveller.mon.name }}
          </dd>
        </div>
        <div :class="{ mark: marked('type') }">
          <dt>{{ t(`${k}.type`) }}</dt>
          <dd>{{ dexType ?? t(`data.shlagemons-type.${traveller.type}.name`) }}</dd>
        </div>
        <div :class="{ mark: marked('level') }">
          <dt>{{ t(`${k}.level`) }}</dt>
          <dd>{{ isDex ? traveller.dexLevel : traveller.level }}</dd>
        </div>
        <template v-if="!isDex">
          <div :class="{ mark: marked('born') }">
            <dt>{{ t(`${k}.born`) }}</dt>
            <dd>{{ traveller.born }}</dd>
          </div>
          <div :class="{ mark: marked('exp') }">
            <dt>{{ t(`${k}.expires`) }}</dt>
            <dd>{{ traveller.expires }}</dd>
          </div>
          <div class="wide more">
            <dt>{{ t(`${k}.motive`) }}</dt>
            <dd>{{ say(traveller.motive) }}</dd>
          </div>
          <div class="wide more">
            <dt>{{ t(`${k}.sign`) }}</dt>
            <dd>{{ say(traveller.sign) }}</dd>
          </div>
        </template>
      </dl>
    </div>
    <div v-if="!isDex" class="mrz">
      <span :class="{ mark: marked('mrz') }">ID&lt;SHLAG&lt;&lt;{{ traveller.mrz }}</span>{{ '<'.repeat(30) }}
    </div>
    <div v-if="verdict && !isDex" class="stamp" :class="verdict.refused ? 'stamp--no' : 'stamp--yes'">
      {{ t(`${k}.${verdict.refused ? 'refused' : 'admitted'}`) }}
    </div>
  </div>
</template>

<style scoped>
/* Une carte d'identité ; assombrie en thème sombre (à la fin du bloc). */
.card {
  --accent: #1d4ed8;
  --photo: 5.25rem;
  position: relative;
  display: flex;
  flex-direction: column;
  max-height: 100%;
  overflow: hidden;
  border: 3px solid #15131c;
  border-radius: 0.75rem;
  background: #eef2ff;
  color: #101a33;
  text-align: left;
}
.card--dex {
  --accent: #b3123a;
  background: #fff4e6;
}
.band {
  display: flex;
  flex: none;
  align-items: center;
  justify-content: space-between;
  gap: 0.25rem;
  min-height: 1.875rem;
  padding: 0.125rem 0.5rem;
  border-bottom: 3px solid #15131c;
  background: var(--accent);
  color: #fff;
  font-size: 0.75rem;
  font-weight: 800;
  line-height: 1.1;
}
.band svg {
  width: 1.5rem;
  height: 1.5rem;
  flex: none;
}
.body {
  display: grid;
  grid-template-columns: var(--photo) minmax(0, 1fr);
  align-items: center;
  gap: 0.375rem 0.5rem;
  min-height: 0;
  padding: 0.5rem;
}
.shot {
  display: grid;
  place-items: center;
  height: var(--photo);
  border: 2px solid #15131c;
  border-radius: 0.375rem;
  background: #c7d2fe;
}
.card--dex .shot {
  background: #ffdcb0;
}
.shot img {
  width: calc(var(--photo) - 0.5rem);
  height: calc(var(--photo) - 0.5rem);
  object-fit: contain;
}
.sig {
  display: block;
  width: 100%;
  overflow: visible;
  fill: none;
  stroke: #101a33;
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}
dl {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: 1fr 1fr;
  gap: 0.25rem 0.5rem;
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
  color: var(--accent);
  font-size: 0.625rem;
  font-weight: 800;
  line-height: 1.15;
}
dd {
  margin: 0;
  overflow-wrap: anywhere;
  font-size: 0.8125rem;
  font-weight: 700;
  line-height: 1.2;
}
.mrz {
  flex: none;
  overflow: hidden;
  padding: 0.25rem 0.5rem;
  border-top: 2px solid #15131c;
  background: #fff;
  font:
    0.6875rem/1.2 ui-monospace,
    monospace;
  white-space: nowrap;
}
.stamp {
  position: absolute;
  right: 0.375rem;
  bottom: 1.5rem;
  padding: 0.125rem 0.5rem;
  border: 4px solid;
  border-radius: 0.5rem;
  background: rgb(255 255 255 / 0.88);
  font-family: 'Shlag Poster', Impact, sans-serif;
  font-size: 1.375rem;
  line-height: 1.15;
  white-space: nowrap;
  transform: rotate(-9deg);
  animation: stamp 0.18s cubic-bezier(0.5, 0, 0.9, 0.5);
}
.stamp--no {
  color: #b91c1c;
}
.stamp--yes {
  color: #15803d;
}
@keyframes stamp {
  from {
    opacity: 0;
    transform: rotate(-9deg) scale(2.8);
  }
}
.mark {
  border-radius: 0.25rem;
  outline: 3px solid #dc2626;
  outline-offset: 1px;
}
/* un peu juste : tout y est, en plus serré */
@container card (max-height: 20.5rem) {
  .card {
    --photo: 3.5rem;
  }
  .band {
    min-height: 1.625rem;
    font-size: 0.6875rem;
  }
  .body {
    gap: 0.125rem 0.5rem;
    padding: 0.25rem 0.375rem;
  }
  dl {
    gap: 0.125rem 0.375rem;
  }
  dt {
    font-size: 0.5625rem;
  }
  dd {
    font-size: 0.75rem;
    line-height: 1.1;
  }
  .mrz {
    padding-block: 0.0625rem;
  }
}
/* peu de place : photo et signature à gauche, l'essentiel à droite */
@container card (max-height: 13rem) {
  .card {
    --photo: 2.875rem;
  }
  .band {
    min-height: 1.25rem;
    font-size: 0.625rem;
  }
  .band svg {
    width: 1.125rem;
    height: 1.125rem;
  }
  .body {
    grid-template-rows: auto 1fr;
    gap: 0.125rem 0.375rem;
    align-items: start;
    padding: 0.1875rem 0.3125rem;
  }
  .sig {
    grid-column: 1;
    grid-row: 2;
  }
  dl {
    grid-column: 2;
    grid-row: 1 / 3;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0 0.25rem;
  }
  /* en petit, ce qui se vérifie d'un coup d'œil ; le reste en agrandissant */
  .more,
  .mrz {
    display: none;
  }
  dt {
    font-size: 0.5rem;
  }
  dd {
    font-size: 0.6875rem;
    line-height: 1.1;
    letter-spacing: -0.025em;
  }
  .stamp {
    bottom: 0.75rem;
    font-size: 1rem;
  }
}
/* étroite et basse : la colonne de photo passe au-dessus (comparaison avec le Dex) */
@container card (max-height: 13rem) and (max-width: 10rem) {
  .sig {
    grid-column: 2;
    grid-row: 1;
    align-self: center;
  }
  dl {
    grid-column: 1 / -1;
    grid-row: 2;
  }
}
/* étroite mais haute : la date d'expiration tient sur une ligne */
@container card (min-height: 13.01rem) and (max-width: 11rem) {
  .card {
    --photo: 3.5rem;
  }
  .body {
    padding: 0.25rem 0.375rem;
  }
  dl {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0.125rem 0.25rem;
  }
  dd {
    font-size: 0.75rem;
    line-height: 1.1;
    letter-spacing: -0.02em;
  }
}
/* agrandie au toucher : toute la scène pour lire */
@container card (max-height: 20.5rem) and (min-width: 16.5rem) {
  .card {
    --photo: 5rem;
    height: 100%;
  }
  .body {
    flex: 1;
    gap: 0.125rem 0.625rem;
    padding: 0.25rem 0.375rem;
  }
  dl {
    grid-template-columns: 1fr 1fr;
    gap: 0.125rem 0.5rem;
  }
  .more,
  .mrz {
    display: block;
  }
  dt {
    font-size: 0.5625rem;
  }
  dd {
    font-size: 0.75rem;
    line-height: 1.1;
  }
  .mrz {
    padding: 0.0625rem 2rem 0.0625rem 0.375rem;
  }
}
@container card (min-width: 17.5rem) and (min-height: 20.51rem) {
  .card {
    --photo: 7rem;
  }
  dd {
    font-size: 0.9375rem;
  }
  dt {
    font-size: 0.6875rem;
  }
  .band {
    min-height: 2.25rem;
    font-size: 0.9375rem;
  }
  .stamp {
    font-size: 1.875rem;
  }
}
:global(html.reduce-motion .card .stamp) {
  animation: none !important;
}
/* Un nom long se resserre plutôt que de laisser une lettre seule. */
dd.who {
  letter-spacing: -0.035em;
  overflow-wrap: normal;
  hyphens: auto;
}
:global(html.dark .douane .card) {
  --accent: #2b4fc4;
  background: #1d2236;
  color: #e8ecff;
}
:global(html.dark .douane .card.card--dex) {
  --accent: #a11236;
  background: #2b1d22;
  color: #ffeaea;
}
/* Le titre de chaque ligne se lit sur le fond sombre. */
:global(html.dark .douane .card dt) {
  color: #93b4ff;
}
:global(html.dark .douane .card.card--dex dt) {
  color: #ff8fa3;
}
:global(html.dark .douane .card .shot) {
  background: #39416a;
}
:global(html.dark .douane .card.card--dex .shot) {
  background: #5a3a2a;
}
:global(html.dark .douane .card .sig) {
  stroke: #e8ecff;
}
:global(html.dark .douane .card .mrz) {
  background: #11141f;
}
:global(html.dark .douane .card .stamp) {
  background: rgb(15 18 30 / 0.9);
}
:global(html.dark .douane .card .stamp--no) {
  color: #f87171;
}
:global(html.dark .douane .card .stamp--yes) {
  color: #4ade80;
}
</style>
