<script setup lang="ts">
import type { Marker } from 'leaflet'
import type { Occupation } from '~/data/villageOccupation'
import type { VillagePOI, VillageZone } from '~/type'
import { render } from 'vue'
import { useLeafletMap } from '~/composables/leaflet/useLeafletMap'
import { useLeafletMarker } from '~/composables/leaflet/useLeafletMarker'
import { usePoiMarkers } from '~/composables/leaflet/usePoiMarkers'
import { OCCUPATION_POSTERS } from '~/data/villageOccupation'
import { occupationSpots } from '~/utils/occupationSpots'

/**
 * Interactive Leaflet map displaying points of interest for a village.
 *
 * @example
 * <VillageMap :village="village" @select="onPoi" />
 *
 * ```ts
 * const village: VillageZone = {
 *   id: 'village-caca-boudin',
 *   name: 'Village Caca-Boudin',
 *   type: 'village',
 *   villageType: 'basic',
 *   position: { lat: 0, lng: 0 },
 *   map: {
 *     center: { lat: 0, lng: 0 },
 *     min: { lat: -10, lng: -10 },
 *     max: { lat: 10, lng: 10 },
 *   },
 *   minLevel: 1,
 *   pois: {
 *     shop: {
 *       id: 'shop',
 *       type: 'shop',
 *       label: 'Shop du Village',
 *       position: { lat: 0, lng: 0 },
 *       items: [],
 *     },
 *     arena: {
 *       id: 'arena',
 *       type: 'arena',
 *       label: 'Arène du Village',
 *       position: { lat: 1, lng: 1 },
 *     },
 *   },
 * }
 * ```
 */
const props = defineProps<{
  readonly village: VillageZone
  readonly activePoiId?: string | null
  /** Village occupé : fascistes et affiches posés sur la carte. */
  readonly occupation?: Occupation
}>()
const emit = defineEmits<{
  (e: 'select', poi: VillagePOI): void
  (e: 'thug', id: string): void
}>()

const { mapRef, map, setTileLayer } = useLeafletMap({
  center: [props.village.map.center.lat, props.village.map.center.lng],
  tileUrl: `/map/${props.village.id}/tiles/{z}/{x}/{y}.webp`,
  zoom: 2,
  bounds: {
    min: [props.village.map.min.lat, props.village.map.min.lng],
    max: [props.village.map.max.lat, props.village.map.max.lng],
  },
})
const slots = useSlots()
const { t } = useI18n()

onMounted(() => {
  const leaflet = map.value!
  const markers = usePoiMarkers(leaflet)

  function buildHtml(poi: VillagePOI): string {
    if (slots.poi) {
      const vnode = slots.poi({ poi })
      const container = document.createElement('div')
      render(vnode[0], container)
      return container.innerHTML
    }
    return `<img src="/icons/village/${poi.id}.webp" alt="${poi.label}" class="h-16 w-16" />`
  }

  watch(
    () => props.village,
    (village) => {
      markers.clear()
      setTileLayer(`/map/${village.id}/tiles/{z}/{x}/{y}.webp`)
      map.value?.setView([village.map.center.lat, village.map.center.lng])
      map.value?.setMaxBounds([
        [village.map.min.lat, village.map.min.lng],
        [village.map.max.lat, village.map.max.lng],
      ])
      Object.values(village.pois).forEach(poi => markers.add(poi, buildHtml(poi), p => emit('select', p)))
      markers.highlight(props.activePoiId ?? undefined)
    },
    { immediate: true, deep: true },
  )

  watch(
    () => props.activePoiId,
    (id) => {
      markers.highlight(id ?? undefined)
      if (id) {
        const poi = props.village.pois[id]
        if (poi)
          map.value?.panTo([poi.position.lat, poi.position.lng])
      }
      else {
        map.value?.panTo([props.village.map.center.lat, props.village.map.center.lng])
      }
    },
    { immediate: true },
  )

  let occupiers: Marker[] = []
  const clearOccupiers = () => {
    occupiers.forEach(m => m.remove())
    occupiers = []
  }
  watch(() => props.occupation, (occupation) => {
    clearOccupiers()
    if (!occupation)
      return
    const spots = occupationSpots(props.village)
    const town = t(`components.panel.VillageF.tab.${occupation.mission}`)
    spots.posters.forEach((at, i) => {
      const key = `data.villageOccupation.poster.${OCCUPATION_POSTERS[i]}.title`
      occupiers.push(useLeafletMarker({
        map: leaflet,
        position: at,
        html: `<div class="vo-poster">${t(key, { town })}</div>`,
        size: 84,
      }))
    })
    ;[occupation.chief, ...occupation.thugs].forEach((thug, i) => {
      if (!spots.thugs[i])
        return
      const marker = useLeafletMarker({
        map: leaflet,
        position: spots.thugs[i],
        html: thug.icon
          ? `<span class="vo-thug ${thug.icon}"></span>`
          : `<img class="vo-thug" src="/characters/${thug.id}/${thug.id}.webp" alt="">`,
        size: 56,
        interactive: true,
        title: thug.name,
      })
      marker.on('click', () => emit('thug', thug.id))
      occupiers.push(marker)
    })
  }, { immediate: true })
  onUnmounted(clearOccupiers)
})

function getTarget() {
  if (props.activePoiId) {
    const poi = props.village.pois[props.activePoiId]
    if (poi)
      return poi.position
  }
  return props.village.map.center
}
</script>

<template>
  <div class="relative h-full w-full animate-fade-in animate-duration-300">
    <LeafletCenterMapButton :map="map" :get-target="getTarget" />
    <div ref="mapRef" class="h-full w-full" :aria-label="t('components.village.Map.ariaLabel')" />
  </div>
</template>

<style>
.vo-thug {
  width: 100%;
  height: 100%;
  border: 3px solid #b3121f;
  border-radius: 9999px;
  background: #fff7e6;
  object-fit: contain;
}
.vo-poster {
  padding: 0.25rem;
  border: 2px solid #15131c;
  background: #b3121f;
  color: #fff7e6;
  font:
    400 0.75rem/1.05 'Shlag Poster',
    Impact,
    sans-serif;
  text-align: center;
  text-transform: uppercase;
  rotate: -4deg;
}
</style>
