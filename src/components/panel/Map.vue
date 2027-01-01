<script setup lang="ts">
import type LeafletMap from '~/components/leaflet/map.vue'
import type { VillageZone, Zone, ZoneId } from '~/type/zone'
import { storeToRefs } from 'pinia'
import { computed, nextTick, onMounted, toRef, watch } from 'vue'
import { VF_ANCHOR } from '~/data/villageF'
import { zonesData } from '~/data/zones'

/**
 * World map, for long trips. It replaces the scene while open and closes
 * itself once a zone is chosen: the player lands straight in that zone.
 */
const { t } = useI18n()
const zone = useZoneStore()
const layout = useLayoutStore()
const mainPanel = useMainPanelStore()
const travel = useZoneTravelStore()
const accessibility = useAccessibilityStore()
const reducedMotion = useReducedMotion()
const { currentZoneId } = storeToRefs(zone)
const ui = useUIStore()
const mapRef = ref<InstanceType<typeof LeafletMap> | null>(null)

/** The zone clicked once, waiting for the « go » button (same on mouse and touch). */
const zoneFavorites = useZoneFavoriteStore()
const preview = ref<{ id: ZoneId, html: string, locked: boolean } | null>(null)

// --- Village F : une île, pas une zone. Sa fiche a le même « Y aller » que les autres.
const anomaly = useAnomalyStore()
const villageF = useVillageFStore()
const islandCard = ref(false)
const onIsland = computed(() => mainPanel.current === 'villageF' && villageF.arrived)
const islandKnown = computed(() => anomaly.active && villageF.found)
function showIsland() {
  preview.value = null
  islandCard.value = true
}
function goIsland() {
  if (travel.active)
    return
  islandCard.value = false
  layout.closeMap()
  useQuests().go({ kind: 'villageF' })
}
useBackLayer(() => {
  islandCard.value = false
}, () => islandCard.value, { overMap: true })
watch(preview, (p) => {
  if (p)
    islandCard.value = false
})

// « Back » (mobile gesture, Escape) closes the zone card first, then the map.
useBackLayer(() => {
  preview.value = null
}, () => !!preview.value, { overMap: true })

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
const isHere = computed(() => !onIsland.value && preview.value?.id === currentZoneId.value)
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
/** Jumps to the card of a zone of the same cluster: a village from its zone, and back. */
const showCard = (id: ZoneId) => browse(zonesData.find(z => z.id === id) ?? null, 'next')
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
  // Depuis l'île, on rentre en bateau jusqu'à la zone choisie.
  if (onIsland.value) {
    mainPanel.reset()
    if (id !== from)
      zone.setZone(id)
    if (accessibility.zoneTravelMode !== 'off' && !reducedMotion.value)
      travel.step('village-f', id, { fromMap: true, shortSea: true })
    else
      layout.closeMap()
    return
  }
  // Signal capté mais jamais débarqué : choisir sa propre zone, c'est quitter la plage.
  if (id === from && mainPanel.current === 'villageF')
    mainPanel.reset()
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
const focusId = computed(() => {
  const from = travel.active ? travel.fromId : null
  return from && from !== 'village-f'
    ? from
    : currentZoneId.value
})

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

function stopName(id: typeof travel.toId) {
  if (id === 'village-f')
    return t('components.leaflet.map.villageF')
  const z = zonesData.find(zn => zn.id === id)
  return z
    ? t(z.name)
    : ''
}
const fromName = computed(() => stopName(travel.fromId))
const toName = computed(() => stopName(travel.toId))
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
    <ZoneHeader v-if="!ui.isMobile && !travel.crossing" />
    <div
      ref="root"
      class="zone-map relative w-full flex-1 overflow-hidden"
      :style="travel.active ? { opacity: travel.fade } : undefined"
    >
      <LeafletMap ref="mapRef" @select="onSelect" @preview="preview = $event; islandCard = false" @island="showIsland" @island-go="goIsland" />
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
        <!-- Wide map: a round arrow on each side, the neighbour's name on hover. -->
        <button
          v-if="prevZone"
          v-tooltip="t(prevZone.name)"
          type="button"
          class="zone-card__arrow zone-card__arrow--side zone-card__arrow--prev"
          :class="{ 'is-locked': !canAccess(prevZone) }"
          :aria-label="t('components.panel.Map.prevZone', { zone: t(prevZone.name) })"
          @click="goPrev"
        >
          <span class="i-carbon:chevron-left" aria-hidden="true" />
          <span v-if="!canAccess(prevZone)" class="zone-card__arrow-lock i-carbon:locked" aria-hidden="true" />
        </button>
        <button
          v-if="nextZone"
          v-tooltip="t(nextZone.name)"
          type="button"
          class="zone-card__arrow zone-card__arrow--side zone-card__arrow--next"
          :class="{ 'is-locked': !canAccess(nextZone) }"
          :aria-label="t('components.panel.Map.nextZone', { zone: t(nextZone.name) })"
          @click="goNext"
        >
          <span class="i-carbon:chevron-right" aria-hidden="true" />
          <span v-if="!canAccess(nextZone)" class="zone-card__arrow-lock i-carbon:locked" aria-hidden="true" />
        </button>
        <UiCloseButton class="zone-card__close" :label="t('components.panel.Map.closeCard')" @click="preview = null" />
        <div :key="preview.id" class="zone-card__page" :class="slide && `is-${slide}`">
          <div v-if="index >= 0" class="zone-card__meta">
            <span class="zone-card__count">{{ t('components.panel.Map.zoneCount', { n: index + 1, total: wildZones.length }) }}</span>
            <span v-if="isHere" class="zone-card__here">{{ t('components.panel.Map.here') }}</span>
          </div>
          <div class="zone-card__info" v-html="preview.html" />
          <QuestZoneList v-if="!preview.locked" :zone-id="preview.id" />
          <LaboratoryObjectiveBar v-if="preview.locked && previewZone?.requiresLaboratoryUnlock" class="mt-2" />
          <PanelMapVillageProgress v-if="!preview.locked && previewZone?.type === 'village'" :village="previewZone as VillageZone" />
          <ZoneTypeAdvice v-if="!preview.locked && isWild(preview.id)" :zone-id="preview.id" />
          <ZoneFavoritePicker v-if="!preview.locked && zoneFavorites.supportsFavorite(preview.id)" :zone-id="preview.id" />
          <!-- Two halves: village(s) on the left (empty when the zone has none), « Go » on the right. -->
          <div v-if="!preview.locked" class="zone-card__foot">
            <div class="zone-card__half">
              <button
                v-if="previewZone?.type === 'village' && anchorId"
                type="button"
                class="zone-card__back"
                @click="showCard(anchorId)"
              >
                <span class="i-carbon:undo" aria-hidden="true" />
                {{ t('components.panel.Map.backToZone') }}
              </button>
              <PanelMapVillageDoor
                v-for="village in villages"
                v-else
                :key="village.id"
                :village="village"
                :named="villages.length > 1"
                @open="showCard(village.id)"
              />
              <button
                v-if="islandKnown && preview.id === VF_ANCHOR"
                type="button"
                class="zone-card__back"
                @click="showIsland"
              >
                <span class="i-mdi:sail-boat" aria-hidden="true" />
                {{ t('components.leaflet.map.villageF') }}
              </button>
            </div>
            <div class="zone-card__half">
              <button
                v-tooltip="t('components.panel.Map.goHint')"
                type="button"
                class="zone-card__go"
                @click="onSelect(preview.id)"
              >
                <span class="i-carbon:arrow-right" aria-hidden="true" />
                {{ t('components.panel.Map.go') }}
              </button>
            </div>
          </div>
        </div>
        <!-- Narrow map: the two neighbours side by side, under the content. -->
        <div v-if="prevZone || nextZone" class="zone-card__nav">
          <button
            v-if="prevZone"
            type="button"
            class="zone-card__arrow"
            :class="{ 'is-locked': !canAccess(prevZone) }"
            :aria-label="t('components.panel.Map.prevZone', { zone: t(prevZone.name) })"
            @click="goPrev"
          >
            <span class="i-carbon:chevron-left" aria-hidden="true" />
            <span v-if="!canAccess(prevZone)" class="zone-card__arrow-lock i-carbon:locked" aria-hidden="true" />
          </button>
          <span v-else class="zone-card__arrow-gap" />
          <span class="zone-card__nav-count">{{ t('components.panel.Map.zoneCount', { n: index + 1, total: wildZones.length }) }}</span>
          <button
            v-if="nextZone"
            type="button"
            class="zone-card__arrow"
            :class="{ 'is-locked': !canAccess(nextZone) }"
            :aria-label="t('components.panel.Map.nextZone', { zone: t(nextZone.name) })"
            @click="goNext"
          >
            <span class="i-carbon:chevron-right" aria-hidden="true" />
            <span v-if="!canAccess(nextZone)" class="zone-card__arrow-lock i-carbon:locked" aria-hidden="true" />
          </button>
          <span v-else class="zone-card__arrow-gap" />
        </div>
      </div>
      <div
        v-if="islandCard && !travel.active"
        class="zone-card"
        role="dialog"
        :aria-label="t('components.leaflet.map.villageF')"
      >
        <UiCloseButton class="zone-card__close" :label="t('components.panel.Map.closeCard')" @click="islandCard = false" />
        <div class="zone-card__page">
          <div class="zone-card__island">
            <img src="/map/main/icons/village-f.svg" alt="" class="h-16 w-16 flex-none" draggable="false">
            <div class="min-w-0">
              <b class="block">{{ t('components.leaflet.map.villageF') }}</b>
              <span class="block text-xs opacity-70">{{ t('components.panel.Map.islandSub') }}</span>
              <span v-if="onIsland" class="zone-card__here inline-block text-xs">{{ t('components.panel.Map.here') }}</span>
            </div>
          </div>
          <button type="button" class="zone-card__go" @click="goIsland">
            <span class="i-mdi:sail-boat" aria-hidden="true" />
            {{ t('components.panel.Map.go') }}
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
        <span v-if="!travel.crossing" class="travel-note travel-paused">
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
/* Round arrows: beside the card on a wide map (name on hover), in a row at its foot on a narrow one. */
.zone-card__arrow {
  position: relative;
  display: grid;
  flex: none;
  place-items: center;
  width: 2.75rem;
  height: 2.75rem;
  padding: 0;
  border: 1.5px solid rgb(var(--brand-solid) / 0.55);
  border-radius: 50%;
  background: color-mix(in srgb, rgb(var(--brand-solid)) 14%, rgb(255 255 255));
  color: rgb(var(--brand-ink));
  font-size: 1.375rem;
  cursor: pointer;
}
.zone-card__arrow:hover {
  background: rgb(var(--brand-solid));
  color: rgb(var(--brand-on));
}
.zone-card__arrow:active {
  scale: 0.94;
}
.zone-card__arrow.is-locked {
  border-color: rgb(128 128 150 / 0.4);
  background: color-mix(in srgb, rgb(128 128 150) 14%, rgb(255 255 255));
  color: rgb(110 110 130);
}
.zone-card__arrow.is-locked:hover {
  background: color-mix(in srgb, rgb(128 128 150) 30%, rgb(255 255 255));
  color: rgb(60 60 80);
}
.dark .zone-card__arrow {
  background: color-mix(in srgb, rgb(var(--brand-solid)) 22%, rgb(24 24 32));
}
.dark .zone-card__arrow:hover {
  background: rgb(var(--brand-solid));
}
.dark .zone-card__arrow.is-locked {
  background: color-mix(in srgb, rgb(128 128 150) 18%, rgb(24 24 32));
  color: rgb(150 150 170);
}
.zone-card__arrow-lock {
  position: absolute;
  right: -0.1875rem;
  bottom: -0.1875rem;
  box-sizing: content-box;
  padding: 0.1875rem;
  border: 1px solid rgb(128 128 150 / 0.4);
  border-radius: 50%;
  background: rgb(255 255 255);
  color: rgb(90 90 110);
  font-size: 0.5625rem;
}
.dark .zone-card__arrow-lock {
  background: rgb(24 24 32);
  color: rgb(170 170 190);
}
/* Beside the card, anchored to its bottom: same spot whatever the card's height. */
.zone-card__arrow--side {
  display: none;
  position: absolute;
  bottom: 1rem;
}
.zone-card__arrow--prev {
  left: -3.5rem;
}
.zone-card__arrow--next {
  right: -3.5rem;
}
.zone-card__nav {
  /* Last row of the card: always at the same spot above the bottom edge. */
  display: grid;
  grid-template-columns: 2.75rem 1fr 2.75rem;
  align-items: center;
  padding: 0.5rem 1rem 1rem;
  border-top: 1px solid rgb(128 128 150 / 0.2);
}
.zone-card__nav-count {
  font-size: 0.75rem;
  font-weight: 600;
  text-align: center;
  opacity: 0.7;
}
@container zmap (min-width: 42rem) {
  .zone-card__arrow--side {
    display: grid;
  }
  .zone-card__nav {
    display: none;
  }
}
@container zmap (max-width: 41.99rem) {
  .zone-card__count {
    display: none;
  }
}
.zone-card__arrow:focus-visible {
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
.zone-card__island {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding-right: 2.5rem;
}
.zone-card__page > .zone-card__go {
  flex: none;
}
.zone-card__foot {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;
}
.zone-card__half {
  display: flex;
  gap: 0.5rem;
  min-width: 0;
}
/* Species: big tiles with name and badges, instead of the 26 px bubbles of the tooltip. */
.zone-card__info :deep(.zt-head) {
  flex-direction: column;
  align-items: stretch;
  gap: 0.75rem;
}
.zone-card__info :deep(.zt-mons) {
  --sz: 4.25rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  justify-content: center;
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
    /* Centred while it fits, scrolls from the left edge when it does not. */
    justify-content: safe center;
    overflow-x: auto;
    padding-bottom: 0.125rem;
  }
}
.zone-card__back {
  flex: 1;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.375rem;
  min-height: 2.75rem;
  padding: 0 0.5rem;
  border: 1px solid rgb(128 128 150 / 0.4);
  border-radius: 0.625rem;
  background: rgb(128 128 150 / 0.12);
  color: inherit;
  font-size: 0.875rem;
  font-weight: 700;
  cursor: pointer;
}
.zone-card__back:hover {
  background: rgb(128 128 150 / 0.25);
}
.zone-card__go {
  flex: 1;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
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
