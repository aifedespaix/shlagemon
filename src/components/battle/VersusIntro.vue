<script setup lang="ts">
import type { Character } from '~/type/character'
import type { DexShlagemon } from '~/type/shlagemon'
import { isMotionReduced } from '~/utils/motion'

/**
 * Face-à-face avant un combat de dresseur : les deux camps arrivent chacun de son
 * côté, le « VS » claque au milieu, puis le rideau s'ouvre sur la scène et le
 * portrait de l'adversaire glisse jusqu'à la place qu'il y tiendra.
 */
const props = defineProps<{
  title: string
  mon: DexShlagemon
  trainer: Character
  /** Le rideau s'ouvre. */
  leaving?: boolean
  /** Durée de l'ouverture (ms). */
  openMs: number
  /** Portrait en scène où l'adversaire doit atterrir ; sans lui, il part avec son camp. */
  landing?: () => HTMLElement | null
}>()

const { t } = useI18n()

const root = ref<HTMLElement | null>(null)
const foeArt = ref<HTMLElement | null>(null)

/** Rectangle réellement dessiné : une image « contain » ne remplit pas sa boîte. */
function drawnRect(el: HTMLElement) {
  const box = el.getBoundingClientRect()
  if (!(el instanceof HTMLImageElement) || !el.naturalWidth)
    return box
  const scale = Math.min(box.width / el.naturalWidth, box.height / el.naturalHeight)
  const width = el.naturalWidth * scale
  const height = el.naturalHeight * scale
  return new DOMRect(box.x + (box.width - width) / 2, box.y + (box.height - height) / 2, width, height)
}

/** Une copie du portrait sort de son camp (qui la rognerait) et vole jusqu'à la scène. */
function flyToScene() {
  const portrait = (el?: HTMLElement | null) => el?.querySelector<HTMLElement>('img, [role="img"]')
  const source = portrait(foeArt.value)
  const target = portrait(props.landing?.())
  if (!root.value || !source || !target || isMotionReduced() || typeof source.animate !== 'function')
    return
  const from = drawnRect(source)
  const to = drawnRect(target)
  if (!from.width || !to.width)
    return
  const origin = root.value.getBoundingClientRect()
  const clone = source.cloneNode(true) as HTMLElement
  // Sans ses classes : l'image rejouerait son fondu d'arrivée.
  // Et son adresse de secours (hors du <picture>) : on garde l'image vraiment chargée.
  if (clone instanceof HTMLImageElement) {
    clone.removeAttribute('class')
    clone.src = (source as HTMLImageElement).currentSrc
  }
  Object.assign(clone.style, {
    position: 'absolute',
    left: `${from.x - origin.x}px`,
    top: `${from.y - origin.y}px`,
    width: `${from.width}px`,
    height: `${from.height}px`,
    maxWidth: 'none',
    maxHeight: 'none',
    zIndex: '2',
    transformOrigin: '0 0',
  })
  root.value.append(clone)
  source.style.visibility = 'hidden'
  clone.animate([
    { transform: 'none' },
    { transform: `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(${to.width / from.width})` },
  ], { duration: props.openMs, easing: 'cubic-bezier(0.65, 0, 0.25, 1)', fill: 'forwards' })
}

watch(() => props.leaving, leaving => leaving && flyToScene())
</script>

<template>
  <div ref="root" class="versus" :class="{ leaving: props.leaving }" :style="{ '--open': `${props.openMs}ms` }" role="status">
    <strong class="title">{{ props.title }}</strong>
    <div class="side ally">
      <!-- En miroir, comme dans la scène : les images regardent à gauche, et l'adversaire est à droite. -->
      <ShlagemonImage :id="props.mon.base.id" :alt="t(props.mon.base.name)" :shiny="props.mon.isShiny" :ultra="props.mon.isUltra" class="art -scale-x-100" />
      <b>{{ t(props.mon.base.name) }}</b>
    </div>
    <span class="vs" aria-hidden="true">VS</span>
    <div class="side foe">
      <div ref="foeArt" class="art">
        <AnomalyAura :active="props.trainer.aura">
          <CharacterImage :id="props.trainer.id" :alt="props.trainer.name" :icon="props.trainer.icon" class="object-contain" />
        </AnomalyAura>
      </div>
      <b>{{ props.trainer.name }}</b>
    </div>
  </div>
</template>

<style scoped>
.versus {
  position: absolute;
  inset: 0;
  z-index: 40;
  display: grid;
  grid-template-rows: auto 1fr 1fr;
  overflow: hidden;
  background: rgb(15 23 42 / 0.92);
  color: #fff;
  text-align: center;
  pointer-events: none;
}
.title {
  padding: 10px 12px 4px;
  font-size: 20px;
  font-weight: 900;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}
.side {
  display: flex;
  min-height: 0;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 6px;
  font-weight: 800;
}
.side .art {
  min-height: 0;
  width: 100%;
  flex: 1;
  object-fit: contain;
}
.side :deep(img) {
  max-height: 100%;
  object-fit: contain;
}
.ally {
  grid-row: 3;
  background: #1d4ed8;
  clip-path: polygon(0 18%, 100% 0, 100% 100%, 0 100%);
  padding-top: 24px;
  animation: from-left 0.3s cubic-bezier(0.2, 0.8, 0.3, 1.2) both;
}
.foe {
  grid-row: 2;
  background: #b91c1c;
  clip-path: polygon(0 0, 100% 0, 100% 82%, 0 100%);
  padding-bottom: 24px;
  animation: from-right 0.3s cubic-bezier(0.2, 0.8, 0.3, 1.2) both;
}
.vs {
  position: absolute;
  top: 55%;
  left: 50%;
  z-index: 1;
  translate: -50% -50%;
  font-size: 56px;
  font-style: italic;
  font-weight: 900;
  -webkit-text-stroke: 3px #0f172a;
  paint-order: stroke fill;
  animation: stamp 0.25s 0.38s ease-out both;
}
/* Grand écran : les deux camps face à face, de gauche à droite. */
@container scene (min-width: 700px) {
  .versus {
    grid-template-columns: 1fr 1fr;
    grid-template-rows: auto 1fr;
  }
  .title {
    grid-column: 1 / -1;
  }
  .ally {
    grid-area: 2 / 1;
    clip-path: polygon(0 0, 100% 0, 88% 100%, 0 100%);
    padding: 12px 48px 12px 12px;
  }
  .foe {
    grid-area: 2 / 2;
    clip-path: polygon(12% 0, 100% 0, 100% 100%, 0 100%);
    padding: 12px 12px 12px 48px;
  }
  .vs {
    font-size: 88px;
  }
}
@keyframes from-left {
  from {
    transform: translateX(-100%);
  }
}
@keyframes from-right {
  from {
    transform: translateX(100%);
  }
}
@keyframes stamp {
  from {
    opacity: 0;
    scale: 2.6;
  }
}
/* Ouverture : chaque camp repart par son bord et découvre la scène. */
.versus.leaving {
  background: transparent;
  transition: background-color var(--open) ease-in;
}
.leaving .title {
  animation: title-out var(--open) cubic-bezier(0.7, 0, 0.3, 1) both;
}
.leaving .foe {
  animation: to-top var(--open) cubic-bezier(0.7, 0, 0.3, 1) both;
}
.leaving .ally {
  animation: to-bottom var(--open) cubic-bezier(0.7, 0, 0.3, 1) both;
}
.leaving .foe b {
  opacity: 0;
  transition: opacity 0.12s;
}
.leaving .vs {
  animation: burst calc(var(--open) * 0.7) ease-in both;
}
@container scene (min-width: 700px) {
  .leaving .ally {
    animation-name: to-left;
  }
  .leaving .foe {
    animation-name: to-right;
  }
}
/* La course dépasse la taille du camp : le titre occupe aussi de la place au-dessus. */
@keyframes to-top {
  to {
    transform: translateY(-135%);
  }
}
@keyframes title-out {
  to {
    opacity: 0;
    transform: translateY(-100%);
  }
}
@keyframes to-bottom {
  to {
    transform: translateY(105%);
  }
}
@keyframes to-left {
  to {
    transform: translateX(-105%);
  }
}
@keyframes to-right {
  to {
    transform: translateX(105%);
  }
}
@keyframes burst {
  to {
    opacity: 0;
    scale: 3.2;
  }
}
html.reduce-motion .side,
html.reduce-motion .vs,
html.reduce-motion .title {
  animation: none;
}
</style>
