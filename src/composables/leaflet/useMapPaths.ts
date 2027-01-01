import type { LatLngExpression, Map as LeafletMap } from 'leaflet'
import { Polyline, SVG } from 'leaflet'
import { brandColor } from '~/utils/mapColors'

export { buildNextStepPath, buildSimplePath, buildVillagePath, buildZigzagPath, roundPath } from '~/utils/mapPaths'

const renderer = new SVG({ padding: 40 })

/** Kinds of road: open wild route, village branch, dotted next step, and the colored trace of a trip. */
export type RouteKind = 'main' | 'village' | 'next' | 'ferry' | 'trace' | 'traceVillage' | 'traceSea'

interface RouteStyle {
  width: number
  color: string
  dash?: string
}

/** Thin pale line with a dark 1 px edge: reads on both the light land and the dark sea. */
const CASING = 'rgba(28, 20, 56, 0.55)'

function styleOf(kind: RouteKind): RouteStyle {
  switch (kind) {
    case 'village':
      return { width: 3, color: '#e8f7e4' }
    // Route maritime : des pointillés de carte marine.
    case 'ferry':
      return {
        width: 3,
        color: '#ffffff',
        dash: '7 9',
      }
    case 'next':
      return {
        width: 5,
        color: brandColor(),
        dash: '1 12',
      }
    case 'trace':
      return {
        width: 6,
        color: brandColor(),
      }
    case 'traceSea':
      return {
        width: 5,
        color: '#ffffff',
        dash: '2 14',
      }
    case 'traceVillage':
      return {
        width: 4,
        color: brandColor(),
      }
    default:
      return { width: 5, color: '#fff6d6' }
  }
}

export function useMapPaths(map: LeafletMap) {
  /** Draws a road (edge + line) and returns both lines. */
  function drawRoute(path: LatLngExpression[], kind: RouteKind = 'main') {
    const { width, color, dash } = styleOf(kind)
    const common = {
      lineCap: 'round' as const,
      lineJoin: 'round' as const,
      smoothFactor: 1,
      renderer,
      dashArray: dash,
    }
    const border = new Polyline(path, {
      ...common,
      color: CASING,
      weight: width + 2,
      opacity: 1,
    }).addTo(map)
    const line = new Polyline(path, {
      ...common,
      color,
      weight: width,
      opacity: 1,
    }).addTo(map)
    return [border, line]
  }

  return { drawRoute }
}
