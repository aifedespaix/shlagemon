<script setup lang="ts">
import type LeafletMap from '~/components/leaflet/map.vue'
import type { VillageZone, Zone, ZoneId } from '~/type/zone'
import { storeToRefs } from 'pinia'
import { computed, nextTick, onMounted, toRef, watch } from 'vue'
import { zonesData } from '~/data/zones'

/**
 * World map, for long trips. It replaces the scene while open and closes
 * itself once a zone is chosen: the player lands straight in that zone.
 */
const { t } = useI18n()
const zone = useZoneStore()
const layout = useLayoutStore()
const travel = useZoneTravelStore()
const accessibility = useAccessibilityStore()
const reducedMotion = useReducedMotion()
const { currentZoneId } = storeToRefs(zone)
const ui = useUIStore()
const mapRef = ref<InstanceType<typeof LeafletMap> | null>(null)

/** The zone clicked once, waiting for the « go » button (same on mouse and touch). */
const zoneFavorites = useZoneFavoriteStore()
const preview = ref<{ id: ZoneId, html: string, locked: boolean } | null>(null)

// « Back » (mobile gesture, Escape) closes the zone card first, then the map.
useBackLayer(() => {
  preview.value = null
}, () => !!preview.value)

// --- Browsing from card to card (arrows, ← →, swipe) : the wild zones in level order.
const dex = useShlagedexStore()
const { canAccess } = useZoneAccess(toRef(dex, 'highestLevel'))
const wildZones = zonesData.filter(z => z.type === 'sauvage')
const cardRef = ref<HTMLElement | null>(null)
/** Side of the last move, for the card to slide in from the right place. */
const slide = ref<'next' | 'prev' | ''>('')

const previewZone = computed(() => preview.value
  ? zonesData.find(z => z.id === preview.value!.id) ?? null
  : null)
/** Wild zone the card hangs on (a village card browses from its own wild zone). */
const anchorId = computed(() => previewZone.value?.type === 'village'
  ? previewZone.value.attachedTo
  : previewZone.value?.id)
const index = computed(() => wildZones.findIndex(z => z.id === anchorId.value))
const prevZone = computed<Zone | null>(() => index.value > 0
  ? wildZones[index.value - 1]
  : null)
const nextZone = computed<Zone | null>(() => index.value >= 0 && index.value < wildZones.length - 1
  ? wildZones[index.value + 1]
  : null)
const isHere = computed(() => preview.value?.id === currentZoneId.value)
/** Open villages of the zone shown: each one gets a « door » at the bottom of the card. */
const villages = computed<VillageZone[]>(() => {
  const z = previewZone.value
  if (!z || z.type !== 'sauvage' || preview.value?.locked)
    return []
  return zonesData.filter((v): v is VillageZone => v.type === 'village' && v.attachedTo === z.id && canAccess(v))
})

async function browse(target: Zone | null, direction: 'next' | 'prev') {
  if (!target || travel.active)
    return
  const next = mapRef.value?.previewOf(target.id)
  if (!next)
    return
  slide.value = reducedMotion.value ? '' : direction
  preview.value = next
  // The new card may have another height: measure it, then lift the zone above it.
  await nextTick()
  mapRef.value?.centerOn(target.id, {
    animate: !reducedMotion.value,
    offsetY: (cardRef.value?.offsetHeight ?? 0) / 2,
  })
}
const goPrev = () => browse(prevZone.value, 'prev')
const goNext = () => browse(nextZone.value, 'next')

// ← → browse while a card is open. Captured first: Leaflet would pan the map with them.
useEventListener('keydown', (e: KeyboardEvent) => {
  if (!preview.value || travel.active || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey)
    return
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')
    return
  const el = e.target as HTMLElement | null
  if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName)))
    return
  e.preventDefault()
  e.stopPropagation()
  if (e.key === 'ArrowLeft')
    goPrev()
  else
    goNext()
}, { capture: true })

// Swipe sideways on the card (the species row scrolls by itself, it keeps its own gesture).
let swipe: { x: number, y: number } | null = null
function swipeStart(e: TouchEvent) {
  swipe = (e.target as HTMLElement).closest('.zt-mons') || e.touches.length !== 1
    ? null
    : { x: e.touches[0].clientX, y: e.touches[0].clientY }
}
function swipeEnd(e: TouchEvent) {
  if (!swipe)
    return
  const dx = e.changedTouches[0].clientX - swipe.x
  const dy = e.changedTouches[0].clientY - swipe.y
  swipe = null
  if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.5)
    return
  if (dx < 0)
    goNext()
  else
    goPrev()
}

function isWild(id: ZoneId) {
  return zonesData.find(z => z.id === id)?.type === 'sauvage'
}

function onSelect(id: ZoneId) {
  if (!layout.mapOpen)
    return
  preview.value = null
  const from = currentZoneId.value
  if (id !== from)
    zone.setZone(id)
  // Same trace as with the arrows, over the whole distance: the map stays open until the walk is over.
  const played = id !== from
    && zone.currentId !== from
    && accessibility.zoneTravelMode !== 'off'
    && !reducedMotion.value
  if (played) {
    travel.step(from, id, { fromMap: true })
    return
  }
  if (zone.currentId !== from && !reducedMotion.value)
    travel.markArrival()
  layout.closeMap()
}

/** During a trip the map starts from the zone left behind, not from the one already reached. */
const focusId = computed(() => (travel.active ? travel.fromId : null) ?? currentZoneId.value)

onMounted(() => {
  mapRef.value?.centerOn(focusId.value)
})

watch(() => travel.active, (active) => {
  if (active)
    preview.value = null
})
// A card opened from a marker starts a new browsing: no slide.
watch(preview, (p, old) => {
  if (!p || !old)
    slide.value = ''
})

watch(currentZoneId, (id) => {
  if (!travel.active)
    mapRef.value?.centerOn(id)
})

const fromName = computed(() => {
  const z = zonesData.find(zn => zn.id === travel.fromId)
  return z
    ? t(z.name)
    : ''
})
const toName = computed(() => {
  const z = zonesData.find(zn => zn.id === travel.toId)
  return z
    ? t(z.name)
    : ''
})
const stops = computed(() => Math.max(0, travel.route.length - 1))

// Each opening shows the current zone in the middle, once the map has a size.
const root = ref<HTMLElement | null>(null)
let shown = false
useResizeObserver(root, ([entry]) => {
  const visible = entry.contentRect.width > 0 && entry.contentRect.height > 0
  if (visible && !shown && !travel.active)
    mapRef.value?.centerOn(currentZoneId.value)
  shown = visible
})
</script>

<template>
  <div class="min-h-0 w-full flex flex-1 flex-col">
    <!-- Desktop: the same zone bar as in the scene stays at the top (no panel title), its map button lit. -->
    <ZoneHeader v-if="!ui.isMobile" />
    <div
      ref="root"
      class="zone-map relative w-full flex-1 overflow-hidden"
      :style="travel.active ? { opacity: travel.fade } : undefined"
    >
      <LeafletMap ref="mapRef" @select="onSelect" @preview="preview = $event" />
      <!-- One click shows the zone; this button goes there (double click / right click / long press skip it). -->
      <div
        v-if="preview && !travel.active"
        ref="cardRef"
        class="zone-card"
        role="dialog"
        :aria-label="t('components.panel.Map.zoneInfo')"
        @touchstart.passive="swipeStart"
        @touchend.passive="swipeEnd"
      >
        <!-- Wide map: a tab on each side, named after the neighbour. -->
        <button
          v-if="prevZone"
          type="button"
          class="zone-card__tab zone-card__tab--prev"
          :class="{ 'is-locked': !canAccess(prevZone) }"
          :aria-label="t('components.panel.Map.prevZone', { zone: t(prevZone.name) })"
          @click="goPrev"
        >
          <span class="i-carbon:chevron-left" aria-hidden="true" />
          <span class="zone-card__tab-name">{{ t(prevZone.name) }}</span>
          <span v-if="!canAccess(prevZone)" class="i-carbon:locked zone-card__tab-lock" aria-hidden="true" />
        </button>
        <button
          v-if="nextZone"
          type="button"
          class="zone-card__tab zone-card__tab--next"
          :class="{ 'is-locked': !canAccess(nextZone) }"
          :aria-label="t('components.panel.Map.nextZone', { zone: t(nextZone.name) })"
          @click="goNext"
        >
          <span class="i-carbon:chevron-right" aria-hidden="true" />
          <span class="zone-card__tab-name">{{ t(nextZone.name) }}</span>
          <span v-if="!canAccess(nextZone)" class="i-carbon:locked zone-card__tab-lock" aria-hidden="true" />
        </button>
        <UiCloseButton class="zone-card__close" :label="t('components.panel.Map.closeCard')" @click="preview = null" />
        <div :key="preview.id" class="zone-card__page" :class="slide && `is-${slide}`">
          <div v-if="index >= 0" class="zone-card__meta">
            <span>{{ t('components.panel.Map.zoneCount', { n: index + 1, total: wildZones.length }) }}</span>
            <span v-if="isHere" class="zone-card__here">{{ t('components.panel.Map.here') }}</span>
          </div>
          <div class="zone-card__info" v-html="preview.html" />
          <ZoneTypeAdvice v-if="!preview.locked && isWild(preview.id)" :zone-id="preview.id" />
          <ZoneFavoritePicker v-if="!preview.locked && zoneFavorites.supportsFavorite(preview.id)" :zone-id="preview.id" />
          <div v-if="!preview.locked" class="zone-card__foot">
            <span class="zone-card__hint">{{ t('components.panel.Map.goHint') }}</span>
            <button
              type="button"
              class="zone-card__go"
              @click="onSelect(preview.id)"
            >
              <span class="i-carbon:arrow-right" aria-hidden="true" />
              {{ t('components.panel.Map.go') }}
            </button>
          </div>
          <!-- The village hangs off this zone: its own door, apart from the zone arrows. -->
          <button
            v-for="village in villages"
            :key="village.id"
            type="button"
            class="zone-card__door"
            @click="onSelect(village.id)"
          >
            <span class="i-carbon:home flex-none" aria-hidden="true" />
            <span class="min-w-0 flex-1 truncate">{{ t('components.panel.Map.village') }} <b>{{ t(village.name) }}</b></span>
            <span class="zone-card__door-go">{{ t('components.panel.Map.enter') }} <span class="i-carbon:chevron-right" aria-hidden="true" /></span>
          </button>
        </div>
        <!-- Narrow map: the two neighbours side by side, under the content. -->
        <div v-if="prevZone || nextZone" class="zone-card__nav">
          <button
            v-if="prevZone"
            type="button"
            :class="{ 'is-locked': !canAccess(prevZone) }"
            :aria-label="t('components.panel.Map.prevZone', { zone: t(prevZone.name) })"
            @click="goPrev"
          >
            <span class="i-carbon:chevron-left flex-none" aria-hidden="true" />
            <span class="zone-card__nav-name">{{ t(prevZone.name) }}</span>
            <span v-if="!canAccess(prevZone)" class="i-carbon:locked flex-none" aria-hidden="true" />
          </button>
          <span v-else />
          <button
            v-if="nextZone"
            type="button"
            class="is-next"
            :class="{ 'is-locked': !canAccess(nextZone) }"
            :aria-label="t('components.panel.Map.nextZone', { zone: t(nextZone.name) })"
            @click="goNext"
          >
            <span v-if="!canAccess(nextZone)" class="i-carbon:locked flex-none" aria-hidden="true" />
            <span class="zone-card__nav-name">{{ t(nextZone.name) }}</span>
            <span class="i-carbon:chevron-right flex-none" aria-hidden="true" />
          </button>
        </div>
      </div>
      <template v-if="travel.active">
        <!-- A tap anywhere (or Escape) ends the trip at once. -->
        <button
          type="button"
          class="travel-skip"
          :aria-label="t('components.panel.Map.skipLabel')"
          @click="travel.skip()"
        />
        <div class="travel-chip" role="status">
          <span class="min-w-0 truncate opacity-60">{{ fromName }}</span>
          <span class="i-carbon:arrow-right flex-none" aria-hidden="true" />
          <span class="min-w-0 truncate">{{ toName }}</span>
          <span v-if="stops > 1" class="travel-count">{{ stops }}</span>
          <span class="sr-only">{{ t('components.panel.Map.travelling', { from: fromName, to: toName }) }}</span>
        </div>
        <span class="travel-note travel-paused">
          <span class="i-carbon:pause-filled" aria-hidden="true" />
          {{ t('components.panel.Map.paused') }}
        </span>
        <span class="travel-note travel-tap">{{ t('components.panel.Map.skip') }}</span>
      </template>
    </div>
  </div>
</template>

<style scoped>
.zone-map {
  container: zmap / inline-size;
}
.zone-card__page {
  display: grid;
  align-content: start;
  gap: 0.75rem;
  min-height: 0;
  padding: 0.875rem 1rem 1rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  border-radius: inherit;
}
.zone-card__page.is-next {
  animation: zone-card-in-next 0.2s ease-out;
}
.zone-card__page.is-prev {
  animation: zone-card-in-prev 0.2s ease-out;
}
@keyframes zone-card-in-next {
  from {
    opacity: 0;
    transform: translateX(1.5rem);
  }
}
@keyframes zone-card-in-prev {
  from {
    opacity: 0;
    transform: translateX(-1.5rem);
  }
}
.zone-card__meta {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding-right: 2.5rem;
  font-size: 0.6875rem;
  font-weight: 600;
  opacity: 0.8;
}
.zone-card__here {
  padding: 0.0625rem 0.5rem;
  border-radius: 99px;
  background: rgb(var(--brand-solid) / 0.16);
  color: rgb(var(--brand-ink));
  font-weight: 700;
}
/* Tabs: only when the map is wide enough to hold them beside the card. */
.zone-card__tab {
  display: none;
  position: absolute;
  /* Same place and size whatever the height of the card: it is anchored to its bottom. */
  bottom: 0;
  width: 2.75rem;
  height: 8rem;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  padding: 0.375rem 0;
  border: 1.5px solid rgb(var(--brand-solid) / 0.5);
  border-radius: 0.75rem;
  background: color-mix(in srgb, rgb(var(--brand-solid)) 14%, rgb(255 255 255));
  color: rgb(var(--brand-ink));
  font-size: 0.6875rem;
  font-weight: 700;
  cursor: pointer;
}
.zone-card__tab--prev {
  left: -3.25rem;
}
.zone-card__tab--next {
  right: -3.25rem;
}
.zone-card__tab:hover {
  background: rgb(var(--brand-solid));
  color: rgb(var(--brand-on));
}
.zone-card__tab > span:first-child {
  font-size: 1.375rem;
}
.zone-card__tab-name {
  min-height: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  writing-mode: vertical-rl;
}
.zone-card__tab--prev .zone-card__tab-name {
  rotate: 180deg;
}
.zone-card__tab-lock {
  font-size: 0.875rem;
}
.zone-card__tab.is-locked,
.zone-card__nav .is-locked {
  border-color: rgb(128 128 150 / 0.35);
  background: color-mix(in srgb, rgb(128 128 150) 14%, rgb(255 255 255));
  color: rgb(110 110 130);
}
.zone-card__tab.is-locked:hover {
  background: color-mix(in srgb, rgb(128 128 150) 30%, rgb(255 255 255));
  color: rgb(60 60 80);
}
.dark .zone-card__tab,
.dark .zone-card__nav button {
  background: color-mix(in srgb, rgb(var(--brand-solid)) 22%, rgb(24 24 32));
}
.dark .zone-card__tab.is-locked,
.dark .zone-card__nav .is-locked {
  background: color-mix(in srgb, rgb(128 128 150) 18%, rgb(24 24 32));
  color: rgb(150 150 170);
}
.dark .zone-card__tab:hover {
  background: rgb(var(--brand-solid));
}
.zone-card__nav {
  /* Last row of the card: always at the same spot above the bottom edge. */
  padding: 0.5rem 1rem 1rem;
  border-top: 1px solid rgb(128 128 150 / 0.2);
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
}
.zone-card__nav button {
  display: flex;
  align-items: center;
  gap: 0.375rem;
  min-width: 0;
  min-height: 2.5rem;
  padding: 0 0.625rem;
  border: 1.5px solid rgb(var(--brand-solid) / 0.5);
  border-radius: 0.625rem;
  background: color-mix(in srgb, rgb(var(--brand-solid)) 14%, rgb(255 255 255));
  color: rgb(var(--brand-ink));
  font-size: 0.75rem;
  font-weight: 700;
  cursor: pointer;
}
.zone-card__nav .is-next {
  text-align: right;
}
.zone-card__nav-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
@container zmap (min-width: 42rem) {
  .zone-card__tab {
    display: flex;
  }
  .zone-card__nav {
    display: none;
  }
}
@container zmap (max-width: 41.99rem) {
  .zone-card__door:last-child {
    margin-bottom: 0;
    border-radius: 0;
  }
}
/* Village: a door across the foot of the card. */
.zone-card__door {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0 -1rem;
  padding: 0.625rem 1rem;
  border: 0;
  border-top: 1px solid rgb(214 161 74 / 0.5);
  background: rgb(230 162 60 / 0.14);
  color: inherit;
  font-size: 0.8125rem;
  text-align: left;
  cursor: pointer;
}
.zone-card__door:last-child {
  margin-bottom: -1rem;
  border-radius: 0 0 0.6875rem 0.6875rem;
}
.zone-card__door b {
  color: #a76a0c;
}
.dark .zone-card__door b {
  color: #f0c27a;
}
.zone-card__door-go {
  display: inline-flex;
  flex: none;
  align-items: center;
  font-weight: 700;
}
.zone-card__door:hover {
  background: rgb(230 162 60 / 0.26);
}
.zone-card__tab:focus-visible,
.zone-card__nav button:focus-visible,
.zone-card__door:focus-visible {
  outline: 2px solid rgb(var(--brand-solid));
  outline-offset: 2px;
}
.zone-card__close {
  position: absolute;
  top: 0.25rem;
  right: 0.25rem;
  z-index: 1;
  margin: 0 !important;
}
.zone-card :deep(.zt-head) {
  padding-right: 2.5rem;
}
.zone-card {
  position: absolute;
  z-index: 1000;
  /* Never wider than its content needs: centred, 560 px at most, whatever the screen. */
  left: 50%;
  translate: -50% 0;
  width: min(35rem, calc(100% - 1rem));
  bottom: 0.5rem;
  display: grid;
  /* A tall card never leaves the map: its content scrolls inside (the tabs stay outside). */
  grid-template-rows: minmax(0, 1fr) auto;
  max-height: calc(100% - 1rem);
  border-radius: 0.75rem;
  border: 1px solid rgb(128 128 150 / 0.3);
  background: rgb(255 255 255);
  color: rgb(var(--brand-950));
}
:global(.dark .zone-card) {
  background: rgb(24 24 32);
  color: rgb(var(--brand-50));
}
.zone-card__info {
  min-width: 0;
}
.zone-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}
.zone-card__hint {
  font-size: 0.6875rem;
  opacity: 0.6;
}
/* Species: big tiles with name and badges, instead of the 26 px bubbles of the tooltip. */
.zone-card__info :deep(.zt-head) {
  flex-direction: column;
  gap: 0.75rem;
}
.zone-card__info :deep(.zt-mons) {
  --sz: 4.25rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.zone-card__info :deep(.zt-mon) {
  position: relative;
  display: block;
  width: max(var(--sz), 4.5rem);
  height: auto;
  overflow: visible;
  border-radius: 0;
  background: none;
  text-align: center;
}
.zone-card__info :deep(.zt-more) {
  display: none;
}
.zone-card__info :deep(.zt-x) {
  display: block;
}
.zone-card__info :deep(.zt-mon > .zt-img) {
  display: grid;
  place-items: center;
  width: var(--sz);
  height: var(--sz);
  margin-inline: auto;
  border-radius: 0.625rem;
  background: color-mix(in srgb, var(--zt-c, #a8a878) 28%, transparent);
}
.zone-card__info :deep(.zt-mon--unknown > .zt-img) {
  background: rgb(128 128 150 / 0.22);
}
.zone-card__info :deep(.zt-mon img) {
  width: 84%;
  height: 84%;
}
.zone-card__info :deep(.zt-nm) {
  display: block;
  margin-top: 0.1875rem;
  overflow: hidden;
  font-size: 0.6875rem;
  line-height: 1.2;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.zone-card__info :deep(.zt-bd) {
  display: flex;
  gap: 0.125rem;
  align-items: center;
  justify-content: center;
  margin-top: 0.25rem;
}
.zone-card__info :deep(.zt-bd i) {
  display: grid;
  place-items: center;
  box-sizing: border-box;
  width: 0.8125rem;
  height: 0.8125rem;
  border: 1px solid rgb(128 128 150 / 0.35);
  border-radius: 0.25rem;
  background: rgb(255 255 255 / 0.9);
  color: rgb(var(--brand-950));
  font-size: 0.5625rem;
  font-style: normal;
  font-weight: 800;
  line-height: 1;
}
.zone-card__info :deep(.zt-bd i.ok) {
  color: #16a34a;
}
.zone-card__info :deep(.zt-bd i.s) {
  border-color: #e4b72e;
  color: #b07800;
}
.zone-card__info :deep(.zt-bd i.u) {
  border-color: #d946ef;
  color: #c026d3;
}
.zone-card__info :deep(.zt-bd i.r) {
  width: auto;
  min-width: 1.375rem;
  padding: 0 0.1875rem;
}
.zone-card__info :deep(.zt-bd i.r2) {
  border-color: #db2777;
  background: #db2777;
  color: #fff;
}
/* Not obtained yet: empty dashed slot, so the missing criteria stay readable. */
.zone-card__info :deep(.zt-bd i.off) {
  border-style: dashed;
  background: transparent;
  color: rgb(128 128 150);
  opacity: 0.45;
}
.dark .zone-card__info :deep(.zt-bd i) {
  background: rgb(24 24 32 / 0.9);
  color: rgb(var(--brand-50));
}
.dark .zone-card__info :deep(.zt-bd i.ok) {
  color: #4ade80;
}
.dark .zone-card__info :deep(.zt-bd i.s) {
  color: #e4b72e;
}
.dark .zone-card__info :deep(.zt-bd i.u) {
  color: #e879f9;
}
.dark .zone-card__info :deep(.zt-bd i.r2) {
  background: #db2777;
  color: #fff;
}
.dark .zone-card__info :deep(.zt-bd i.off) {
  background: transparent;
  color: rgb(128 128 150);
}
@media (max-width: 639px) {
  /* Bottom sheet: full width, the species scroll sideways. */
  .zone-card {
    left: 0;
    translate: none;
    width: 100%;
    bottom: 0;
    max-height: 100%;
    border-radius: 1rem 1rem 0 0;
    border-width: 1px 0 0;
  }
  .zone-card__info :deep(.zt-mons) {
    --sz: 3.5rem;
    flex-wrap: nowrap;
    overflow-x: auto;
    padding-bottom: 0.125rem;
  }
  .zone-card__foot {
    flex-direction: column-reverse;
    align-items: stretch;
  }
  .zone-card__go {
    justify-content: center;
  }
  .zone-card__hint {
    display: none;
  }
}
.zone-card__go {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  min-height: 2.75rem;
  padding: 0 1rem;
  border: 0;
  border-radius: 0.625rem;
  background: rgb(var(--brand-solid));
  color: rgb(var(--brand-on));
  font-size: 0.875rem;
  font-weight: 700;
  cursor: pointer;
}
.travel-skip {
  position: absolute;
  inset: 0;
  z-index: 1100;
  cursor: pointer;
  background: transparent;
  -webkit-tap-highlight-color: transparent;
}
.travel-chip {
  position: absolute;
  z-index: 1101;
  top: 0.625rem;
  left: 50%;
  translate: -50% 0;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  max-width: calc(100% - 1.5rem);
  padding: 0.3rem 0.875rem;
  border-radius: 9999px;
  border: 1px solid rgb(var(--brand-500) / 0.35);
  background: rgb(255 255 255);
  color: rgb(var(--brand-950));
  font-size: 0.75rem;
  font-weight: 700;
  line-height: 1.2;
  pointer-events: none;
}
:global(.dark .travel-chip) {
  background: rgb(24 24 32);
  color: rgb(var(--brand-50));
}
.travel-count {
  padding: 0 0.4rem;
  border-radius: 9999px;
  background: rgb(var(--brand-solid));
  color: rgb(var(--brand-on));
  font-size: 0.6875rem;
}
.travel-note {
  position: absolute;
  z-index: 1101;
  bottom: 0.625rem;
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.25rem 0.625rem;
  border-radius: 0.5rem;
  background: rgb(20 18 29 / 0.8);
  color: #fff;
  font-size: 0.6875rem;
  font-weight: 600;
  pointer-events: none;
}
.travel-paused {
  left: 0.625rem;
}
.travel-tap {
  right: 0.625rem;
}
</style>
