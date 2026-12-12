import type { Position } from '~/type/zone'

/** Width / height ratio of the travel card map. */
export const TRAVEL_ASPECT = 2
/** Smallest visible span (in map units) so close zones are not over-zoomed. */
const MIN_SPAN = 70
/** Space kept around the route (in map units). */
const PADDING = 22

export interface TravelFrame {
  x: number
  y: number
  w: number
  h: number
}

/**
 * Viewport (SVG viewBox, y pointing down so latitude is flipped) framing a
 * route with some margin and a fixed aspect ratio.
 */
export function travelFrame(points: Position[]): TravelFrame {
  if (!points.length) {
    return {
      x: 0,
      y: 0,
      w: MIN_SPAN,
      h: MIN_SPAN / TRAVEL_ASPECT,
    }
  }
  const xs = points.map(p => p.lng)
  const ys = points.map(p => -p.lat)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minY = Math.min(...ys)
  const maxY = Math.max(...ys)
  let w = Math.max(maxX - minX + PADDING * 2, MIN_SPAN)
  let h = Math.max(maxY - minY + PADDING * 2, MIN_SPAN / TRAVEL_ASPECT)
  if (w / h < TRAVEL_ASPECT)
    w = h * TRAVEL_ASPECT
  else
    h = w / TRAVEL_ASPECT
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  return { x: cx - w / 2, y: cy - h / 2, w, h }
}
