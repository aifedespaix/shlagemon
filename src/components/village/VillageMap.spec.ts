import type { VillagePOI, VillageZone, VillageZoneId } from '~/type'
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import VillageMap from './Map.vue'

const baseVillage: VillageZone = {
  id: 'village-paume' as VillageZoneId,
  name: 'Test',
  type: 'village',
  villageType: 'basic',
  position: { lat: 0, lng: 0 },
  map: {
    center: { lat: 0, lng: 0 },
    min: { lat: -10, lng: -10 },
    max: { lat: 10, lng: 10 },
  },
  minLevel: 1,
  pois: {
    shop: {
      id: 'shop',
      type: 'shop',
      label: 'Shop',
      position: { lat: 0, lng: 0 },
      items: [],
    },
  },
}

// Leaflet needs real layout, which jsdom lacks: the map and marker composables are replaced
// so the spec covers the component logic (markers per POI, refresh on change, selection).
const map = ref({
  setView: vi.fn(),
  setMaxBounds: vi.fn(),
  panTo: vi.fn(),
  getCenter: vi.fn(() => ({ lat: 0, lng: 0 })),
  on: vi.fn(),
  off: vi.fn(),
})
const setTileLayer = vi.fn()
vi.mock('~/composables/leaflet/useLeafletMap', () => ({
  useLeafletMap: () => ({
    mapRef: ref(null),
    map,
    setTileLayer,
  }),
}))

const markers = {
  add: vi.fn(),
  clear: vi.fn(),
  highlight: vi.fn(),
}
vi.mock('~/composables/leaflet/usePoiMarkers', () => ({
  usePoiMarkers: () => markers,
}))

describe('village map', () => {
  beforeEach(() => {
    markers.add.mockClear()
    markers.clear.mockClear()
    markers.highlight.mockClear()
    setTileLayer.mockClear()
  })

  it('adds one marker per point of interest on mount', () => {
    mount(VillageMap, {
      props: { village: baseVillage },
    })
    expect(markers.add).toHaveBeenCalledTimes(1)
    expect(markers.add.mock.calls[0][0].id).toBe('shop')
  })

  it('emits select with the point of interest when its marker is chosen', () => {
    const wrapper = mount(VillageMap, {
      props: { village: baseVillage },
    })
    const onSelect = markers.add.mock.calls[0][2] as (poi: VillagePOI) => void
    onSelect(baseVillage.pois.shop)
    const events = wrapper.emitted('select') as Array<[VillagePOI]> | undefined
    expect(events).toBeTruthy()
    expect(events![0][0].id).toBe('shop')
  })

  it('clears and rebuilds markers when the village changes', async () => {
    const wrapper = mount(VillageMap, {
      props: { village: baseVillage },
    })
    markers.add.mockClear()
    markers.clear.mockClear()
    const newVillage: VillageZone = { ...baseVillage, id: 'village-boule' as VillageZoneId, pois: {} }
    await wrapper.setProps({ village: newVillage } as Partial<InstanceType<typeof VillageMap>['$props']>)
    expect(markers.clear).toHaveBeenCalledTimes(1)
    expect(markers.add).not.toHaveBeenCalled()
    expect(setTileLayer).toHaveBeenCalledWith('/map/village-boule/tiles/{z}/{x}/{y}.webp')
  })
})
