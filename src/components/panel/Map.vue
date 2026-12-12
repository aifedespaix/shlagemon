<script setup lang="ts">
import type LeafletMap from '~/components/leaflet/map.vue'
import type { ZoneId } from '~/type/zone'
import { storeToRefs } from 'pinia'
import { onMounted, watch } from 'vue'

/**
 * World map, for long trips. It replaces the scene while open and closes
 * itself once a zone is chosen: the player lands straight in that zone.
 */
const zone = useZoneStore()
const layout = useLayoutStore()
const { currentZoneId } = storeToRefs(zone)
const mapRef = ref<InstanceType<typeof LeafletMap> | null>(null)

function onSelect(id: ZoneId) {
  if (!layout.mapOpen)
    return
  if (id !== currentZoneId.value)
    zone.setZone(id)
  layout.closeMap()
}

onMounted(() => {
  mapRef.value?.centerOn(currentZoneId.value)
})

watch(currentZoneId, id => mapRef.value?.centerOn(id))

// Each opening shows the current zone in the middle, once the map has a size.
const root = ref<HTMLElement | null>(null)
let shown = false
useResizeObserver(root, ([entry]) => {
  const visible = entry.contentRect.width > 0 && entry.contentRect.height > 0
  if (visible && !shown)
    mapRef.value?.centerOn(currentZoneId.value)
  shown = visible
})
</script>

<template>
  <div ref="root" class="relative w-full flex-1 overflow-hidden">
    <LeafletMap ref="mapRef" @select="onSelect" />
  </div>
</template>
