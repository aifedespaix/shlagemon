import type { Zone } from '~/type/zone'
import type { PathPoint } from '~/utils/mapPaths'
import { buildVillagePath, buildZigzagPath } from '~/utils/mapPaths'

/** A stretch of a trip: the yellow path between wild zones or the green path of a village. */
export interface TravelPart {
  kind: 'wild' | 'village'
  points: PathPoint[]
}

/** Time (ms) of a trip at the default length, scaled by the path length. */
const MS_PER_UNIT = 12.8
const MIN_STEP_MS = 520
const MAX_STEP_MS = 900
/** Longest walk of a trip started from the open map (several zones at once). */
export const MAP_TRIP_MAX_MS = 1300

/** Wild zone a zone hangs from: itself, or the wild zone of a village. */
function anchorOf(zone: Zone, savages: Zone[]): Zone | undefined {
  if (zone.type === 'sauvage')
    return zone
  return savages.find(z => z.id === zone.attachedTo)
}

/**
 * Stretches walked to go from one zone to the next, following the same paths
 * the map draws: village → its wild zone, wild zones along the zigzag, wild
 * zone → village. `savages` is every wild zone of the world, in order.
 */
export function travelParts(from: Zone, to: Zone, savages: Zone[]): TravelPart[] {
  const parts: TravelPart[] = []
  if (from.type === 'village') {
    const pts = buildVillagePath(from, savages)
    if (pts.length) {
      parts.push({
        kind: 'village',
        points: pts.slice().reverse(),
      })
    }
  }
  const a = anchorOf(from, savages)
  const b = anchorOf(to, savages)
  if (a && b && a.id !== b.id) {
    const full = buildZigzagPath(savages)
    const ia = savages.indexOf(a)
    const ib = savages.indexOf(b)
    const lo = Math.min(ia, ib)
    const hi = Math.max(ia, ib)
    const slice = full.slice(lo * 2, hi * 2 + 1)
    parts.push({
      kind: 'wild',
      points: ia <= ib
        ? slice
        : slice.reverse(),
    })
  }
  if (to.type === 'village') {
    const pts = buildVillagePath(to, savages)
    if (pts.length)
      parts.push({ kind: 'village', points: pts })
  }
  return parts
}

/** Length of a path, in map units. */
export function pathLength(points: PathPoint[]): number {
  let total = 0
  for (let i = 1; i < points.length; i++)
    total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])
  return total
}

/** Beginning of a path covering the fraction `f` (0 to 1) of its length. */
export function partialPath(points: PathPoint[], f: number): PathPoint[] {
  if (!points.length)
    return []
  let left = pathLength(points) * Math.min(1, Math.max(0, f))
  const out: PathPoint[] = [points[0]]
  for (let i = 1; i < points.length; i++) {
    const len = Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])
    if (left >= len) {
      out.push(points[i])
      left -= len
      continue
    }
    const r = len
      ? left / len
      : 0
    out.push([
      points[i - 1][0] + (points[i][0] - points[i - 1][0]) * r,
      points[i - 1][1] + (points[i][1] - points[i - 1][1]) * r,
    ])
    break
  }
  return out
}

/** Point of a path at the fraction `f` of its length. */
export function pointAt(points: PathPoint[], f: number): PathPoint {
  const part = partialPath(points, f)
  return part[part.length - 1] ?? [0, 0]
}

/** Duration of the walk along a step: longer trips take longer, within bounds. */
export function stepDuration(parts: TravelPart[], scale: number, chained: boolean, maxMs: number = MAX_STEP_MS): number {
  const length = parts.reduce((sum, p) => sum + pathLength(p.points), 0)
  const base = Math.min(maxMs, Math.max(MIN_STEP_MS, length * MS_PER_UNIT))
  return base * scale * (chained ? 0.72 : 1)
}

export function easeInOut(x: number): number {
  return x < 0.5
    ? 2 * x * x
    : 1 - (-2 * x + 2) ** 2 / 2
}
