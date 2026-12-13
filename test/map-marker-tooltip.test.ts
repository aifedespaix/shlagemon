import type { LeafletMap } from 'leaflet'
import type { Zone } from '../src/type'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useLeafletMarker } from '../src/composables/leaflet/useLeafletMarker'
import { useMapMarkers } from '../src/composables/leaflet/useMapMarkers'

const { useLeafletMarkerMock, useZoneCompletionMock, setTooltipMock } = vi.hoisted(() => ({
  useLeafletMarkerMock: vi.fn(() => ({
    on: vi.fn(),
    off: vi.fn(),
    setIcon: vi.fn(),
    getElement: vi.fn(() => document.createElement('div')),
  })),
  useZoneCompletionMock: vi.fn(),
  setTooltipMock: vi.fn(),
}))

vi.mock('../src/composables/leaflet/useLeafletMarker', () => ({
  useLeafletMarker: useLeafletMarkerMock,
}))

vi.mock('../src/composables/useZoneCompletion', () => ({
  useZoneCompletion: useZoneCompletionMock,
}))

vi.mock('../src/utils/tooltip', () => ({
  setTooltip: setTooltipMock,
}))

vi.mock('../src/stores/zoneVisit', () => ({
  useZoneVisitStore: () => ({ visited: {} }),
}))

function completion(over: Record<string, unknown> = {}) {
  return {
    total: ref(4),
    capturedCount: ref(3),
    shinyCount: ref(1),
    maxRarityCount: ref(0),
    hasKing: ref(true),
    kingDefeated: ref(false),
    arenaCompleted: ref(false),
    ...over,
  }
}

describe('useMapMarkers', () => {
  const zone: Zone = {
    id: 'test-zone',
    name: 'test.zone.name',
    type: 'sauvage',
    position: { lat: 0, lng: 0 },
    minLevel: 1,
    maxLevel: 2,
  }
  const dummyMap = {} as LeafletMap

  function htmlOf() {
    return useLeafletMarkerMock.mock.calls[0][0].html as string
  }

  beforeEach(() => {
    useLeafletMarkerMock.mockClear()
    useZoneCompletionMock.mockReset()
    setTooltipMock.mockClear()
  })

  it('leaves the native title off the marker and uses the shared tooltip', () => {
    useZoneCompletionMock.mockReturnValue(completion())
    useMapMarkers(dummyMap).addMarker(zone)
    const options = (useLeafletMarker as unknown as ReturnType<typeof vi.fn>).mock.calls[0][0]
    expect(options.title).toBeUndefined()
    expect(setTooltipMock).toHaveBeenCalled()
    const value = setTooltipMock.mock.calls[0][1]
    expect(value.html).toBe(true)
    expect(value.content).toContain('3/4')
  })

  it('shows captured count and a partial ring', () => {
    useZoneCompletionMock.mockReturnValue(completion())
    useMapMarkers(dummyMap).addMarker(zone)
    const html = htmlOf()
    expect(html).toContain('3/4')
    expect(html).toContain('zm-some')
    expect(html).toContain('--zm-f:0.75')
  })

  it('marks every state: none, shiny partial, rarity full', () => {
    useZoneCompletionMock.mockReturnValue(completion({
      capturedCount: ref(4),
      shinyCount: ref(2),
      maxRarityCount: ref(4),
    }))
    useMapMarkers(dummyMap).addMarker(zone)
    const html = htmlOf()
    expect(html).toContain('zm-gold')
    expect(html).toContain('zm-st some')
    expect(html).toContain('zm-h all')
  })

  it('shows an empty chip when nothing is captured', () => {
    useZoneCompletionMock.mockReturnValue(completion({
      capturedCount: ref(0),
      shinyCount: ref(0),
    }))
    useMapMarkers(dummyMap).addMarker(zone)
    const html = htmlOf()
    expect(html).toContain('0/4')
    expect(html).toContain('zm-none')
    expect(html).toContain('zm-st none')
  })

  it('flags a closed zone and explains why in its tooltip', () => {
    useZoneCompletionMock.mockReturnValue(completion())
    useMapMarkers(dummyMap).addMarker(zone, {
      lockText: () => 'Bats le roi',
    }, true)
    expect(htmlOf()).toContain('zm-locked')
    const value = setTooltipMock.mock.calls[0][1]
    expect(value.content).toContain('Bats le roi')
  })

  it('does not render the arena icon when a village lacks one', () => {
    useZoneCompletionMock.mockReturnValue(completion())
    const village: Zone = {
      id: 'test-village',
      name: 'test.village.name',
      type: 'village',
      villageType: 'basic',
      position: { lat: 0, lng: 0 },
      minLevel: 1,
      pois: {},
    }
    useMapMarkers(dummyMap).addMarker(village)
    expect(htmlOf()).not.toContain('i-mdi:sword-cross')
  })

  it('shows the arena icon when a village has one', () => {
    useZoneCompletionMock.mockReturnValue(completion())
    const village = {
      id: 'v',
      name: 'v',
      type: 'village',
      villageType: 'basic',
      position: { lat: 0, lng: 0 },
      minLevel: 1,
      pois: {
        arena: { arena: {} },
      },
    } as unknown as Zone
    useMapMarkers(dummyMap).addMarker(village)
    expect(htmlOf()).toContain('i-mdi:sword-cross')
  })
})
