<script setup lang="ts">
import type { Polyline } from 'leaflet'
import type { Zone, ZoneId } from '~/type'
import type { PathPoint } from '~/utils/mapPaths'
import type { TravelPart } from '~/utils/zoneTravel'
import { CircleMarker, Tooltip } from 'leaflet'
import { storeToRefs } from 'pinia'
import { computed, onBeforeUnmount, onMounted, toRef, watch } from 'vue'
import { useLeafletMap } from '~/composables/leaflet/useLeafletMap'
import { useMapMarkers } from '~/composables/leaflet/useMapMarkers'
import { buildSimplePath, buildZigzagPath, useMapPaths } from '~/composables/leaflet/useMapPaths'
import { zonesData } from '~/data/zones'
import { i18n } from '~/modules/i18n'
import { useZoneStore } from '~/stores/zone'
import { partialPath, pathLength } from '~/utils/zoneTravel'
import 'leaflet/dist/leaflet.css'

defineOptions({ inheritAttrs: false })

const props = defineProps<{ zones?: Zone[] }>()
const emit = defineEmits<{
  (e: 'select', id: ZoneId): void
}>()

const { mapRef, map: leafletMap } = useLeafletMap()
const zones = props.zones ?? zonesData
const zoneStore = useZoneStore()
const { currentId } = storeToRefs(zoneStore)

const getTarget = () => zoneStore.current.position

/** Centers the map on a zone, without selecting it. */
function centerOn(id: ZoneId) {
  const zone = zones.find(z => z.id === id)
  const pos = zone?.position
  if (!pos || !leafletMap.value)
    return
  // The map may have just been shown: measure it again before panning.
  leafletMap.value.invalidateSize()
  leafletMap.value.panTo([pos.lat, pos.lng], { animate: false })
}

function selectZone(id: ZoneId) {
  emit('select', id)
  // A trip starts from where the map is now: the director glides the camera.
  if (!useZoneTravelStore().active)
    centerOn(id)
}

defineExpose({
  selectZone,
  centerOn,
})

onMounted(() => {
  const map = leafletMap.value!
  const markers = useMapMarkers(map)
  const { drawPolylineWithBorder } = useMapPaths(map)

  const dex = useShlagedexStore()
  const { canAccess, accessibleZones } = useZoneAccess(toRef(dex, 'highestLevel'))

  zones.forEach((zone) => {
    if (!zone.position)
      return
    const locked = !canAccess(zone)
    markers.addMarker(zone, selectZone, locked)
  })

  markers.highlightActive(currentId.value)
  // During a trip the highlight follows the walk, not the zone already changed.
  const travel = useZoneTravelStore()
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

    const accessibleSavage = savageZones.filter(z =>
      accessibleZones.value.some(a => a.id === z.id),
    )
    const accessibleCount = accessibleSavage.length

    if (accessibleCount > 1) {
      const path = buildZigzagPath(savageZones.slice(0, accessibleCount))
      lines.value.push(...drawPolylineWithBorder(path, '#facc15'))
    }

    villages.forEach((village) => {
      const target = zones.find(z => z.id === village.attachedTo)
      if (!target || !canAccess(village))
        return
      const idx = savageZones.findIndex(z => z.id === target.id)
      const arrival = idx % 2 === 0
        ? 'vertical'
        : 'horizontal'
      const start = arrival === 'vertical'
        ? 'horizontal'
        : 'vertical'
      const path = buildSimplePath(target.position!, village.position!, start)
      const color = '#22c55e'
      lines.value.push(...drawPolylineWithBorder(path, color, 10))
    })
  }

  // The cooldown only matters as a yes/no: watching its value (it moves every
  // 100 ms) rebuilt every marker and every line ten times after each move.
  const inCooldown = computed(() => zoneStore.wildCooldownRemaining > 0)

  function syncMarkers() {
    zones.forEach((zone) => {
      if (!zone.position)
        return
      markers.setInactive(zone.id, inCooldown.value || !canAccess(zone))
    })
    markers.highlightActive(currentId.value)
  }

  watch(accessibleZones, () => {
    syncMarkers()
    draw()
  }, { immediate: true })
  watch(inCooldown, syncMarkers)

  // --- Zone trip: colored trace, walker and highlights drawn on this real map.
  const BRAND = '#8458dd'
  const traceLines: Polyline[][] = []
  const walker = new CircleMarker([0, 0], {
    radius: 11,
    color: '#ffffff',
    weight: 4,
    fillColor: BRAND,
    fillOpacity: 1,
    interactive: false,
  })
  const ring = new CircleMarker([0, 0], {
    radius: 30,
    color: BRAND,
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
    dim: (on: boolean) => lines.value.forEach(l => l.setStyle({
      opacity: on ? 0.35 : 1,
    })),
    trace: (parts: TravelPart[], walked: number) => {
      let done = 0
      parts.forEach((part, i) => {
        const len = pathLength(part.points)
        const local = Math.min(1, Math.max(0, (walked - done) / (len || 1)))
        done += len
        if (!traceLines[i]) {
          const village = part.kind === 'village'
          traceLines[i] = drawPolylineWithBorder([], village ? '#22c55e' : '#facc15', village ? 10 : 14)
        }
        const pts = local > 0
          ? partialPath(part.points, local)
          : []
        traceLines[i].forEach(l => l.setLatLngs(pts))
      })
      walker.bringToFront()
    },
    walker: (point: PathPoint | null) => {
      if (!point) {
        walker.remove()
        return
      }
      walker.setLatLng(point)
      if (!map.hasLayer(walker))
        walker.addTo(map)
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
      if (!map.hasLayer(ring))
        ring.addTo(map)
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
      ring.remove()
      removeCaption()
      lines.value.forEach(l => l.setStyle({ opacity: 1 }))
    },
  })
  onBeforeUnmount(() => travel.registerMap(null))
})
</script>

<template>
  <div class="relative h-full w-full">
    <LeafletCenterMapButton :map="leafletMap" :get-target="getTarget" />
    <div ref="mapRef" class="h-full w-full" v-bind="$attrs" />
  </div>
</template>

<style>
/* Zone name shown during a trip (Leaflet tooltip, outside the component's scope). */
.leaflet-tooltip.travel-cap {
  padding: 2px 9px;
  border: 0;
  border-radius: 7px;
  background: rgb(132 88 221);
  box-shadow: none;
  color: #fff;
  font-size: 12px;
  font-weight: 700;
}
.leaflet-tooltip-bottom.travel-cap::before {
  display: none;
}
</style>
