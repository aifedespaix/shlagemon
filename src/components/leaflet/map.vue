<script setup lang="ts">
import type { LeafletMouseEvent, Polyline } from 'leaflet'
import type { Zone, ZoneId } from '~/type'
import type { PathPoint } from '~/utils/mapPaths'
import type { TravelPart } from '~/utils/zoneTravel'
import { CircleMarker, DivIcon, Marker, Tooltip } from 'leaflet'
import { storeToRefs } from 'pinia'
import { computed, onBeforeUnmount, onMounted, ref, toRef, unref, watch } from 'vue'
import { useLeafletMap } from '~/composables/leaflet/useLeafletMap'
import { useMapMarkers } from '~/composables/leaflet/useMapMarkers'
import { buildNextStepPath, buildVillagePath, buildZigzagPath, roundPath, useMapPaths } from '~/composables/leaflet/useMapPaths'
import { VF_ANCHOR, VF_PORT, VF_POSITION, VF_SEA_ROUTE } from '~/data/villageF'
import { zonesData } from '~/data/zones'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { useLaboratoryStore } from '~/stores/laboratory'
import { useZoneStore } from '~/stores/zone'
import { LAB_UNLOCK_SPECIES } from '~/utils/labObjective'
import { brandColor } from '~/utils/mapColors'
import { zoneCondition } from '~/utils/zoneCondition'
import { partialPath, pathLength } from '~/utils/zoneTravel'
import 'leaflet/dist/leaflet.css'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ zones?: Zone[] }>()

const emit = defineEmits<{
  (e: 'select', id: ZoneId): void
  /** Touch: a zone was tapped once (info to show), or `null` when the player taps elsewhere. */
  (e: 'preview', preview: { id: ZoneId, html: string, locked: boolean } | null): void
  /** The Village F island was tapped (it is not a zone of the world). */
  (e: 'island'): void
  /** Double click, right click or long press on the island: travel at once. */
  (e: 'islandGo'): void
}>()

const anomaly = useAnomalyStore()
const travel = useZoneTravelStore()
const { t } = useI18n()
const legendOpen = ref(false)
const { mapRef, map: leafletMap } = useLeafletMap()
const zones = props.zones ?? zonesData
const zoneStore = useZoneStore()
const { currentId } = storeToRefs(zoneStore)

const getTarget = () => zoneStore.current.position

/**
 * Centers the map on a zone, without selecting it. `offsetY` lifts the zone above the middle
 * (pixels): the zone card covers the bottom of the map. `animate` glides instead of jumping.
 */
function centerOn(id: ZoneId, opts: { animate?: boolean, offsetY?: number } = {}) {
  const zone = zones.find(z => z.id === id)
  const pos = zone?.position
  const map = leafletMap.value
  if (!pos || !map)
    return
  // The map may have just been shown: measure it again before panning.
  map.invalidateSize()
  let target: [number, number] = [pos.lat, pos.lng]
  if (opts.offsetY) {
    const point = map.project(target, map.getZoom()).add([0, opts.offsetY])
    const moved = map.unproject(point, map.getZoom())
    target = [moved.lat, moved.lng]
  }
  map.panTo(target, opts.animate
    ? { animate: true, duration: 0.55, easeLinearity: 0.2 }
    : { animate: false })
}

/** Card content of a zone (filled once the markers exist). */
let previewOf: (id: ZoneId) => { id: ZoneId, html: string, locked: boolean } | null = () => null

function selectZone(id: ZoneId) {
  emit('select', id)
  // A trip starts from where the map is now: the director glides the camera.
  if (!travel.active)
    centerOn(id)
}

defineExpose({
  selectZone,
  centerOn,
  previewOf: (id: ZoneId) => previewOf(id),
})

onMounted(() => {
  const map = leafletMap.value!
  const markers = useMapMarkers(map)
  previewOf = markers.previewOf
  const { drawRoute } = useMapPaths(map)

  const dex = useShlagedexStore()
  const progress = useZoneProgressStore()
  const laboratory = useLaboratoryStore()
  const { canAccess, accessibleZones } = useZoneAccess(toRef(dex, 'highestLevel'))

  /** Why a closed zone is closed, in a sentence. */
  function lockText(zone: Zone): string {
    const cond = zoneCondition(zone, {
      zones,
      canAccess,
      highestLevel: dex.highestLevel,
      laboratoryUnlocked: !!unref(laboratory.unlocked),
      isKingDefeated: id => progress.isKingDefeated(id),
    })
    switch (cond?.kind) {
      case 'king':
        return t('components.leaflet.map.lockKing', {
          zone: t(cond.zone.name),
        })
      case 'level':
        return t('components.leaflet.map.lockLevel', { level: cond.level })
      case 'zone':
        return t('components.leaflet.map.lockZone', {
          zone: t(cond.zone.name),
        })
      case 'laboratory':
        return t('components.leaflet.map.lockLab', {
          owned: dex.shlagemons.filter(m => m.base.speciality !== 'legendary').length,
          total: LAB_UNLOCK_SPECIES,
        })
      default:
        return ''
    }
  }

  zones.forEach((zone) => {
    if (!zone.position)
      return
    markers.addMarker(zone, {
      onSelect: selectZone,
      onPreview: p => emit('preview', p),
      onLocked: z => toast.info(t('components.leaflet.map.toastLocked', {
        zone: t(z.name),
        why: lockText(z),
      }), { category: 'system', level: 0, pop: true }),
      lockText,
    }, !canAccess(zone))
  })

  markers.highlightActive(currentId.value)
  const quests = useQuests()
  const lock = useFeatureLockStore()
  watch(() => lock.areAchievementsLocked
    ? { counts: {} }
    : quests.mapQuests.value, next => markers.setQuests(next), { immediate: true })
  map.on('click', () => emit('preview', null))
  // Le Village F (et sa route maritime) n'apparaît qu'une fois son signal capté.
  const vfMarker = new Marker([...VF_POSITION], {
    keyboard: true,
    icon: new DivIcon({
      className: 'vf-marker',
      iconSize: [96, 84],
      iconAnchor: [48, 44],
      html: '<img class="vf-marker__img" src="/map/main/icons/village-f.svg" alt="" draggable="false"><span class="vf-marker__name"></span>',
    }),
  })
  vfMarker.on('click', () => emit('island'))
  // Mêmes raccourcis que les autres lieux : on y va sans passer par la fiche.
  vfMarker.on('dblclick contextmenu', (e) => {
    (e as LeafletMouseEvent).originalEvent.preventDefault()
    emit('islandGo')
  })
  const vfRoute: Polyline[] = []
  const pier = new CircleMarker([...VF_PORT], {
    radius: 5,
    color: '#1c1438',
    weight: 2,
    fillColor: '#ffffff',
    fillOpacity: 1,
    interactive: false,
  })
  const villageF = useVillageFStore()
  watch(() => anomaly.active && villageF.found, (shown) => {
    vfRoute.splice(0).forEach(l => l.remove())
    if (!shown) {
      vfMarker.remove()
      pier.remove()
      return
    }
    const anchor = zones.find(z => z.id === VF_ANCHOR)?.position
    if (anchor) {
      vfRoute.push(...drawRoute([
        [anchor.lat, anchor.lng],
        [...VF_PORT],
      ], 'village'))
    }
    vfRoute.push(...drawRoute(roundPath(VF_SEA_ROUTE.map((p): PathPoint => [...p]), 8), 'ferry'))
    pier.addTo(map)
    vfMarker.addTo(map)
    vfMarker.getElement()!.querySelector('.vf-marker__name')!.textContent = t('components.leaflet.map.villageF')
  }, { immediate: true })
  // During a trip the highlight follows the walk, not the zone already changed.
  watch(currentId, (id) => {
    if (!travel.active)
      markers.highlightActive(id)
  })

  const savageZones = zones.filter(z => z.type === 'sauvage' && z.position)
  const villages = zones.filter(z => z.type === 'village' && z.position)

  // Plain array: Leaflet layers must not be wrapped in Vue reactive proxies.
  const lines: { value: Polyline[] } = { value: [] }

  function clear() {
    lines.value.forEach(l => l.remove())
    lines.value = []
  }

  function draw() {
    clear()

    const unlocked = savageZones.filter(z =>
      accessibleZones.value.some(a => a.id === z.id),
    ).length

    if (unlocked > 1)
      lines.value.push(...drawRoute(roundPath(buildZigzagPath(savageZones.slice(0, unlocked))), 'main'))

    // Dotted step towards the next zone to open: the goal is always on the map.
    const next = buildNextStepPath(savageZones, unlocked)
    if (next.length)
      lines.value.push(...drawRoute(roundPath(next), 'next'))

    villages.forEach((village) => {
      if (!canAccess(village))
        return
      const path = buildVillagePath(village, savageZones)
      if (path.length)
        lines.value.push(...drawRoute(roundPath(path), 'village'))
    })
  }

  // The cooldown only matters as a yes/no: watching its value (it moves every
  // 100 ms) rebuilt every marker and every line ten times after each move.
  const inCooldown = computed(() => zoneStore.wildCooldownRemaining > 0)

  function syncMarkers() {
    zones.forEach((zone) => {
      if (!zone.position)
        return
      markers.setState(zone.id, !canAccess(zone), inCooldown.value)
    })
    markers.highlightActive(currentId.value)
  }

  watch(accessibleZones, () => {
    syncMarkers()
    draw()
  }, { immediate: true })
  watch(inCooldown, syncMarkers)

  // --- Zone trip: colored trace, walker and highlights drawn on this real map.
  const traceLines: Polyline[][] = []
  const smoothParts = new WeakMap<PathPoint[], PathPoint[]>()
  const walker = new CircleMarker([0, 0], {
    radius: 11,
    color: '#ffffff',
    weight: 4,
    fillColor: brandColor(),
    fillOpacity: 1,
    interactive: false,
  })
  const boat = new Marker([0, 0], {
    interactive: false,
    zIndexOffset: 1000,
    icon: new DivIcon({
      className: 'travel-boat',
      iconSize: [96, 84],
      iconAnchor: [48, 70],
      html: '<svg viewBox="0 0 56 48" aria-hidden="true"><svg width="56" height="37" viewBox="0 0 56 37"><g class="travel-boat__hull" stroke="#15131c" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"><path d="M25 32V3" fill="none"/><path d="M25 5L8 26h17z" fill="#f4f1ea"/><path d="M25 3q15 9 16 23H25z" fill="#c2102c"/><path d="M6 31h36q7 0 11-5-2 12-10 16H13q-6-4-7-11z" fill="#8a5a34"/><path d="M10 36h36" fill="none" stroke="#5e3b18"/></g></svg><path class="travel-boat__wave" d="M2 37q6-5 13 0t13 0 13 0 13 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>',
    }),
  })
  const ring = new CircleMarker([0, 0], {
    radius: 30,
    color: brandColor(),
    weight: 4,
    fill: false,
    interactive: false,
  })
  let caption: Tooltip | null = null
  let captionId: ZoneId | null = null

  function removeCaption() {
    caption?.remove()
    caption = null
    captionId = null
  }

  travel.registerMap({
    map,
    center: (point: PathPoint) => map.panTo(point, { animate: false }),
    dim: (on: boolean) => [
      ...lines.value,
      ...vfRoute,
    ].forEach(l => l.setStyle({
      opacity: on ? 0.35 : 1,
    })),
    trace: (parts: TravelPart[], walked: number) => {
      let done = 0
      parts.forEach((part, i) => {
        const len = pathLength(part.points)
        const local = Math.min(1, Math.max(0, (walked - done) / (len || 1)))
        done += len
        if (!traceLines[i]) {
          traceLines[i] = drawRoute([], part.kind === 'sea'
            ? 'traceSea'
            : part.kind === 'village'
              ? 'traceVillage'
              : 'trace')
        }
        // Same rounded corners as the road underneath; the walk is measured on the raw path.
        let smooth = smoothParts.get(part.points)
        if (!smooth) {
          smooth = roundPath(part.points)
          smoothParts.set(part.points, smooth)
        }
        const pts = local > 0
          ? partialPath(smooth, local)
          : []
        traceLines[i].forEach(l => l.setLatLngs(pts))
      })
      walker.bringToFront()
    },
    walker: (point: PathPoint | null, atSea = false, west = false) => {
      if (!point || atSea)
        walker.remove()
      if (!point || !atSea)
        boat.remove()
      if (!point)
        return
      // En mer, le marcheur monte dans sa barque.
      if (atSea) {
        boat.setLatLng(point)
        if (!map.hasLayer(boat))
          boat.addTo(map)
        boat.getElement()?.classList.toggle('travel-boat--west', west)
        return
      }
      walker.setLatLng(point)
      if (!map.hasLayer(walker)) {
        walker.setStyle({
          fillColor: brandColor(),
        })
        walker.addTo(map)
      }
      walker.bringToFront()
    },
    focus: (id: ZoneId | null, progress = 1) => {
      const zone = id
        ? zones.find(z => z.id === id)
        : undefined
      if (!zone?.position) {
        ring.remove()
        removeCaption()
        return
      }
      const pos: PathPoint = [zone.position.lat, zone.position.lng]
      ring.setLatLng(pos)
      ring.setRadius(26 + 8 * (1 + 0.8 * Math.sin(Math.min(1, progress) * Math.PI)))
      ring.setStyle({
        opacity: Math.min(1, progress * 3),
      })
      if (!map.hasLayer(ring)) {
        ring.setStyle({
          color: brandColor(),
        })
        ring.addTo(map)
      }
      if (captionId !== zone.id) {
        removeCaption()
        caption = new Tooltip({
          permanent: true,
          direction: 'bottom',
          className: 'travel-cap',
          offset: [0, 14],
          opacity: 1,
          interactive: false,
        })
          .setContent(i18n.global.t(zone.name))
          .setLatLng(pos)
        map.addLayer(caption)
        captionId = zone.id
      }
    },
    active: (id: ZoneId) => markers.highlightActive(id),
    clear: () => {
      traceLines.forEach(pair => pair.forEach(l => l.remove()))
      traceLines.length = 0
      walker.remove()
      boat.remove()
      ring.remove()
      removeCaption()
      ;[
        ...lines.value,
        ...vfRoute,
      ].forEach(l => l.setStyle({ opacity: 1 }))
    },
  })
  onBeforeUnmount(() => travel.registerMap(null))
})
</script>

<template>
  <div class="relative h-full w-full">
    <LeafletCenterMapButton v-if="!travel.crossing" :map="leafletMap" :get-target="getTarget" />
    <WeatherChip class="map-weather" />
    <div v-if="!travel.crossing" class="map-legend">
      <div v-if="legendOpen" id="map-legend-card" class="map-legend__card" role="note">
        <b>{{ t('components.leaflet.map.legend.title') }}</b>
        <span class="map-legend__row"><i class="map-legend__ring" style="--c: #9a97a8" />{{ t('components.leaflet.map.legend.none') }}</span>
        <span class="map-legend__row"><i class="map-legend__ring" style="--c: rgb(var(--brand-solid))" />{{ t('components.leaflet.map.legend.some') }}</span>
        <span class="map-legend__row"><i class="map-legend__ring" style="--c: #16a34a" />{{ t('components.leaflet.map.legend.all') }}</span>
        <span class="map-legend__row"><i class="map-legend__ring" style="--c: #e8a800" />{{ t('components.leaflet.map.legend.perfect') }}</span>
        <span class="map-legend__row"><span class="map-legend__star">&#9733;</span>{{ t('components.leaflet.map.legend.shiny') }}</span>
        <span class="map-legend__row"><span class="map-legend__h">100</span>{{ t('components.leaflet.map.legend.rarity') }}</span>
        <span v-if="anomaly.active" class="map-legend__row"><span class="map-legend__star" style="color: #d946ef">&#10022;</span>{{ t('components.leaflet.map.legend.ultra') }}</span>
        <span v-if="anomaly.active" class="map-legend__row"><span class="map-legend__h">200</span>{{ t('components.leaflet.map.legend.rarity200') }}</span>
        <span class="map-legend__row"><span class="map-legend__fav" aria-hidden="true" />{{ t('components.leaflet.map.legend.favorite') }}</span>
        <span class="map-legend__row"><span class="i-carbon:locked text-sm" aria-hidden="true" />{{ t('components.leaflet.map.legend.locked') }}</span>
        <span class="map-legend__row"><span class="map-legend__dots" aria-hidden="true" />{{ t('components.leaflet.map.legend.next') }}</span>
      </div>
      <button
        v-tooltip="t('components.leaflet.map.legend.toggle')"
        type="button"
        class="map-legend__btn"
        :aria-expanded="legendOpen"
        aria-controls="map-legend-card"
        :aria-label="t('components.leaflet.map.legend.toggle')"
        @click="legendOpen = !legendOpen"
      >
        <span :class="legendOpen ? 'i-carbon:close' : 'i-carbon:help'" class="text-xl" aria-hidden="true" />
      </button>
    </div>
    <div ref="mapRef" class="h-full w-full" v-bind="$attrs" />
  </div>
</template>

<style>
.vf-marker {
  display: flex;
  flex-direction: column;
  align-items: center;
  cursor: pointer;
}
.vf-marker__img {
  width: 64px;
  height: 64px;
  filter: drop-shadow(0 2px 3px rgb(0 0 0 / 0.35));
}
.vf-marker__name {
  padding: 1px 7px;
  border-radius: 9999px;
  background: #e11d48;
  color: #fff;
  font-size: 11px;
  font-weight: 800;
  white-space: nowrap;
}

/* Zone name shown during a trip (Leaflet tooltip, outside the component's scope). */
.travel-boat {
  background: none;
  border: 0;
}
.travel-boat--west > svg {
  transform: scaleX(-1);
}
.travel-boat__hull {
  transform-origin: 28px 40px;
  animation: travel-boat-roll 1.1s ease-in-out infinite alternate;
}
.travel-boat__wave {
  animation: travel-boat-wave 0.55s ease-in-out infinite alternate;
}
@keyframes travel-boat-roll {
  from {
    transform: rotate(-7deg);
  }
  to {
    transform: rotate(7deg);
  }
}
@keyframes travel-boat-wave {
  to {
    transform: translateX(4px);
  }
}
html.reduce-motion .travel-boat__hull,
html.reduce-motion .travel-boat__wave {
  animation: none;
}
.leaflet-tooltip.travel-cap {
  padding: 2px 9px;
  border: 0;
  border-radius: 7px;
  background: rgb(var(--brand-solid));
  box-shadow: none;
  color: rgb(var(--brand-on));
  font-size: 12px;
  font-weight: 700;
}
.leaflet-tooltip-bottom.travel-cap::before {
  display: none;
}

/* Dark theme: the terrain art is dimmed so the white road and the markers stay readable. */
html.dark .leaflet-tile-pane {
  filter: brightness(0.6) saturate(0.9);
}
html.dark .leaflet-container {
  background: #243a5c !important;
}

/* --- Zone markers (HTML injected by Leaflet, so global styles) --- */
.zm {
  --zm-disc: rgb(255 255 255 / 0.5);
  --zm-track: rgb(20 20 35 / 0.35);
  --zm-chip-bg: #fff;
  --zm-chip-edge: rgb(0 0 0 / 0.18);
  --zm-chip-ink: #1c1b22;
  --zm-full: #15803d;
  --zm-zero: #8a8797;
  --zm-star-none: #c4c1cf;
  --zm-h-edge: #c4c1cf;
  --zm-h-ink: #a09dae;
  --zm-lock-bg: #2a2838;
  --zm-lock-edge: #fff;
  display: flex;
  flex-direction: column;
  align-items: center;
  user-select: none;
}
.map-weather {
  position: absolute;
  z-index: 1000;
  top: 10px;
  left: 10px;
  height: 32px;
  --sc-glass: rgb(255 255 255 / 0.92);
  --sc-fg: #14121d;
}
html.dark .map-weather {
  --sc-glass: rgb(24 24 32 / 0.92);
  --sc-fg: #f1f0f7;
}
.zm-ico {
  position: relative;
  width: 48px;
  height: 48px;
}
.zm-img {
  position: relative;
  display: block;
  width: 48px;
  height: 48px;
}
.zm-disc {
  position: absolute;
  left: -5px;
  top: -5px;
  width: 58px;
  height: 58px;
  border-radius: 50%;
  background: var(--zm-disc);
}
html.dark .zm {
  --zm-disc: rgb(15 18 30 / 0.55);
  --zm-track: rgb(255 255 255 / 0.22);
  --zm-chip-bg: #1b1d2b;
  --zm-chip-edge: rgb(255 255 255 / 0.2);
  --zm-chip-ink: #f1f0f7;
  --zm-full: #4ade80;
  --zm-zero: #a3a1b3;
  --zm-star-none: #5d5b6e;
  --zm-h-edge: #5d5b6e;
  --zm-h-ink: #a3a1b3;
  --zm-lock-bg: #f1f0f7;
  --zm-lock-edge: #1b1d2b;
}
html.dark .zm .zm-lock {
  color: #1b1d2b;
}
.zm-ring {
  position: absolute;
  left: -5px;
  top: -5px;
  width: 58px;
  height: 58px;
  border-radius: 50%;
  --zm-c: #9a97a8;
  background: conic-gradient(var(--zm-c) calc(var(--zm-f, 0) * 1turn), var(--zm-track) 0);
  -webkit-mask: radial-gradient(circle, transparent 24px, #000 25px, #000 29px, transparent 30px);
  mask: radial-gradient(circle, transparent 24px, #000 25px, #000 29px, transparent 30px);
}
.zm-ring.zm-some {
  --zm-c: rgb(var(--brand-solid));
}
.zm-ring.zm-full {
  --zm-c: #16a34a;
}
.zm-ring.zm-gold {
  --zm-c: #e8a800;
}
.zm-chip {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-top: 2px;
  padding: 1px 7px;
  border-radius: 9999px;
  background: var(--zm-chip-bg);
  border: 1px solid var(--zm-chip-edge);
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.2);
  color: var(--zm-chip-ink);
  font-size: 11px;
  font-weight: 800;
  line-height: 17px;
  white-space: nowrap;
}
.zm-n.full {
  color: var(--zm-full);
}
.zm-n.zero {
  color: var(--zm-zero);
}
.zm-st {
  font-size: 10px;
}
.zm-st.none {
  color: var(--zm-star-none);
}
.zm-st.some {
  color: rgb(var(--brand-solid));
}
.zm-st.all {
  color: #e8a800;
}
.zm-u {
  font-size: 10px;
}
.zm-u.none {
  color: var(--zm-star-none);
}
.zm-u.some {
  color: #a855f7;
}
.zm-u.all {
  color: #d946ef;
}
.zm-h {
  padding: 0 3px;
  border: 1px solid var(--zm-h-edge);
  border-radius: 4px;
  color: var(--zm-h-ink);
  font-size: 9.5px;
  line-height: 13px;
}
.zm-h.some {
  border-color: rgb(var(--brand-solid));
  color: rgb(var(--brand-solid));
}
.zm-h.all {
  border-color: #e8a800;
  background: #e8a800;
  color: #fff;
}
.zm-arena {
  display: flex;
  align-items: center;
  margin-top: -4px;
  padding: 3px 8px;
  border-radius: 9999px;
  background: rgb(15 15 25 / 0.75);
}
.zm-lock {
  position: absolute;
  right: -4px;
  bottom: -3px;
  display: none;
  place-items: center;
  width: 20px;
  height: 20px;
  border: 2px solid var(--zm-lock-edge);
  border-radius: 50%;
  background: var(--zm-lock-bg);
  color: #fff;
  font-size: 11px;
}
/* Favorite Shlagémon of the zone: its head in a bubble, on the top right corner. */
.zm-quest {
  display: none;
  position: absolute;
  top: -0.25rem;
  left: -0.25rem;
  z-index: 3;
  min-width: 1.375rem;
  height: 1.375rem;
  align-items: center;
  justify-content: center;
  gap: 1px;
  border: 2px solid rgb(var(--brand-solid));
  border-radius: 9999px;
  background: var(--zm-chip-bg);
  color: rgb(var(--brand-ink));
  font-size: 0.75rem;
  font-weight: 800;
  line-height: 1;
}
.zm-has-quest .zm-quest {
  display: flex;
}
.zm-main-quest .zm-quest {
  border-color: #fff;
  background: rgb(var(--brand-solid));
  color: rgb(var(--brand-on));
}
.zm-quest-n:not(:empty) {
  padding-right: 3px;
}
.zm-fav {
  position: absolute;
  z-index: 1;
  right: -13px;
  top: -12px;
  width: 30px;
  height: 30px;
  overflow: hidden;
  border: 2px solid rgb(var(--brand-solid));
  border-radius: 50%;
  background: var(--zm-chip-bg);
  box-shadow: 0 1px 4px rgb(0 0 0 / 0.35);
}
.zm-fav-img,
.zm-fav-img img {
  display: block;
  width: 100%;
  height: 100%;
}
/* The whole sprite stays visible inside the circle, so the head is never cut. */
.zm-fav-img {
  box-sizing: border-box;
  padding: 2px;
}
.zm-fav-img img {
  object-fit: contain;
}
.zm-locked .zm-fav {
  display: none;
}
.zm-locked .zm-lock {
  display: grid;
}
.zm-locked .zm-img,
.zm-busy .zm-img {
  filter: grayscale(1);
  opacity: 0.5;
}
.zm-locked .zm-ring,
.zm-locked .zm-disc,
.zm-locked .zm-chip,
.zm-locked .zm-arena {
  display: none;
}
.zm-busy .zm-chip {
  opacity: 0.6;
}
/* Where the player stands: brand halo (no icon rebuild, only a class). */
.zm-act .zm-img {
  filter: drop-shadow(0 0 5px rgb(var(--brand-solid))) drop-shadow(0 0 12px rgb(var(--brand-solid)));
}
.zm:not(.zm-locked):not(.zm-busy) .zm-fresh {
  animation: zm-pulse 1.6s ease-in-out infinite;
}
@keyframes zm-pulse {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.07);
  }
}
html.reduce-motion .zm .zm-fresh {
  animation: none !important;
}
.leaflet-marker-icon:focus-visible .zm-img {
  outline: 2px solid rgb(var(--brand-solid));
  outline-offset: 3px;
  border-radius: 9999px;
}

/* --- Zone tooltip (rendered in the shared tooltip node) --- */
.tt.zone-tip {
  min-width: 190px;
  text-align: left;
}
.zt {
  display: grid;
  gap: 3px;
}
.zt-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}
.zt-title {
  display: grid;
  gap: 3px;
  min-width: 0;
}
.zt-mons {
  flex: none;
  display: grid;
  grid-template-columns: repeat(3, 26px);
  gap: 3px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.zt-mon {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  overflow: hidden;
  border-radius: 9999px;
  background: var(--zt-c, #a8a878);
  font-size: 10px;
  font-weight: 700;
}
.zt-mon > .zt-img {
  display: block;
  width: 22px;
  height: 22px;
}
.zt-mon img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}
/* Names, badges and the species beyond the 6th only exist in the zone card (panel/Map.vue). */
.zt-nm,
.zt-bd,
.zt-x {
  display: none;
}
.zt-mon--unknown {
  background: rgb(128 128 150 / 0.3);
}
.zt-mon--more {
  background: rgb(128 128 150 / 0.3);
  font-variant-numeric: tabular-nums;
}
.zt b {
  font-size: 13px;
}
.zt-sub {
  margin-bottom: 4px;
  font-size: 11px;
  opacity: 0.75;
}
.zt-row {
  display: flex;
  justify-content: space-between;
  margin-top: 4px;
  font-size: 12px;
  font-weight: 600;
}
.zt-segs {
  display: flex;
  gap: 3px;
}
.zt-segs i {
  flex: 1;
  height: 6px;
  border-radius: 3px;
  background: rgb(128 128 150 / 0.35);
}
.zt-segs i.on.c {
  background: rgb(var(--brand-300, 180 150 240));
}
.zt-segs i.on.s {
  background: linear-gradient(90deg, #f472b6, #fbbf24, #34d399, #60a5fa);
}
.zt-segs i.on.u {
  background: #d946ef;
}
.zt-segs i.on.x {
  background: #ec4899;
}
.zt-segs i.on.g {
  background: #e8a800;
}
.zt-note {
  margin-top: 6px;
  padding-top: 5px;
  border-top: 1px solid rgb(128 128 150 / 0.3);
  font-size: 11.5px;
}
.zt-places {
  display: grid;
  gap: 3px;
  margin: 4px 0 0;
  padding: 6px 0 0;
  border-top: 1px solid rgb(128 128 150 / 0.3);
  list-style: none;
  font-size: 12px;
}
.zt-places li {
  display: flex;
  align-items: center;
  gap: 6px;
}
.zt-places li > span:first-child {
  flex: none;
  width: 14px;
  height: 14px;
  opacity: 0.85;
}
.zt-places em {
  font-style: normal;
  opacity: 0.7;
}
.zt-lock {
  font-weight: 600;
}

/* --- Legend --- */
.map-legend {
  position: absolute;
  z-index: 500;
  left: 0.25rem;
  bottom: 0.25rem;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}
.map-legend__btn {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 0;
  border-radius: 9999px;
  background: rgb(255 255 255 / 0.92);
  box-shadow: 0 0 0 1px rgb(0 0 0 / 0.15);
  color: #1f2937;
  cursor: pointer;
}
.dark .map-legend__btn {
  background: rgb(31 41 55 / 0.92);
  box-shadow: 0 0 0 1px rgb(255 255 255 / 0.18);
  color: #e5e7eb;
}
.map-legend__btn:focus-visible {
  outline: 2px solid rgb(var(--brand-solid));
  outline-offset: 2px;
}
.map-legend__card {
  display: grid;
  gap: 4px;
  max-width: 240px;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgb(255 255 255 / 0.96);
  box-shadow: 0 2px 10px rgb(0 0 0 / 0.3);
  color: #1c1b22;
  font-size: 12px;
  line-height: 1.3;
}
.dark .map-legend__card {
  background: rgb(24 24 32 / 0.96);
  color: #f3f2f7;
}
.map-legend__card b {
  font-size: 11px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  opacity: 0.7;
}
.map-legend__row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.map-legend__ring {
  flex: none;
  width: 14px;
  height: 14px;
  border: 4px solid var(--c);
  border-radius: 50%;
}
.map-legend__star {
  flex: none;
  width: 14px;
  color: #e8a800;
  text-align: center;
}
.map-legend__h {
  flex: none;
  padding: 0 3px;
  border: 1px solid #e8a800;
  border-radius: 4px;
  color: #b07f00;
  font-size: 9.5px;
  font-weight: 800;
  line-height: 13px;
}
.map-legend__fav {
  flex: none;
  width: 14px;
  height: 14px;
  border: 2px solid rgb(var(--brand-solid));
  border-radius: 50%;
}
.map-legend__dots {
  flex: none;
  width: 14px;
  height: 0;
  border-top: 4px dotted rgb(var(--brand-solid));
}
</style>
