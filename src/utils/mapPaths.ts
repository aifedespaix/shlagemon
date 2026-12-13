import type { Position, Zone } from '~/type'

/** Point of a map path, as `[lat, lng]`. */
export type PathPoint = [number, number]

/**
 * Yellow path linking the wild zones in order, with right angles that
 * alternate between "vertical first" and "horizontal first". Segment `i`
 * (from zone `i` to zone `i + 1`) owns the points `2i` to `2i + 2`.
 */
export function buildZigzagPath(zones: Zone[]): PathPoint[] {
  const path: PathPoint[] = []
  let alternate = true

  for (let i = 0; i < zones.length - 1; i++) {
    const from = zones[i].position
    const to = zones[i + 1].position

    if (i === 0)
      path.push([from.lat, from.lng])

    if (alternate) {
      path.push([to.lat, from.lng])
      path.push([to.lat, to.lng])
    }
    else {
      path.push([from.lat, to.lng])
      path.push([to.lat, to.lng])
    }

    alternate = !alternate
  }

  return path
}

/** Green path between a wild zone and its village: one right angle. */
export function buildSimplePath(
  from: Position,
  to: Position,
  first: 'vertical' | 'horizontal' = 'vertical',
): PathPoint[] {
  if (first === 'vertical') {
    return [
      [from.lat, from.lng],
      [to.lat, from.lng],
      [to.lat, to.lng],
    ]
  }
  return [
    [from.lat, from.lng],
    [from.lat, to.lng],
    [to.lat, to.lng],
  ]
}

/** Path of a village from its wild zone, as the map draws it. */
export function buildVillagePath(village: Zone, savages: Zone[]): PathPoint[] {
  if (village.type !== 'village')
    return []
  const target = savages.find(z => z.id === village.attachedTo)
  if (!target)
    return []
  const idx = savages.indexOf(target)
  const arrival = idx % 2 === 0
    ? 'vertical'
    : 'horizontal'
  const start = arrival === 'vertical'
    ? 'horizontal'
    : 'vertical'
  return buildSimplePath(target.position, village.position, start)
}

/**
 * Same path with its right angles rounded: each corner is replaced by a small
 * quadratic curve of at most `radius` map units (never more than half of a side).
 * The result is a plain polyline, since Leaflet cannot draw arcs.
 *
 * @param points - Path to smooth.
 * @param radius - Corner radius, in map units (1 unit = 4 px at the map's zoom).
 * @param steps - Segments used to draw each corner.
 */
export function roundPath(points: PathPoint[], radius = 4, steps = 6): PathPoint[] {
  if (points.length < 3 || radius <= 0)
    return points.slice()
  const out: PathPoint[] = [points[0]]
  for (let i = 1; i < points.length - 1; i++) {
    const a = points[i - 1]
    const b = points[i]
    const c = points[i + 1]
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1])
    const l2 = Math.hypot(c[0] - b[0], c[1] - b[1])
    const r = Math.min(radius, l1 / 2, l2 / 2)
    if (r < 0.01) {
      out.push(b)
      continue
    }
    const p1: PathPoint = [b[0] + (a[0] - b[0]) * r / l1, b[1] + (a[1] - b[1]) * r / l1]
    const p2: PathPoint = [b[0] + (c[0] - b[0]) * r / l2, b[1] + (c[1] - b[1]) * r / l2]
    for (let s = 0; s <= steps; s++) {
      const t = s / steps
      const u = 1 - t
      out.push([
        u * u * p1[0] + 2 * u * t * b[0] + t * t * p2[0],
        u * u * p1[1] + 2 * u * t * b[1] + t * t * p2[1],
      ])
    }
  }
  out.push(points[points.length - 1])
  return out
}

/**
 * Points of the last stretch of a zigzag path: the step from the last of
 * `unlocked` wild zones to the next one, which the map draws dotted.
 *
 * @param savages - Every wild zone, in order.
 * @param unlocked - How many of them are open.
 */
export function buildNextStepPath(savages: Zone[], unlocked: number): PathPoint[] {
  if (unlocked < 1 || unlocked >= savages.length)
    return []
  const full = buildZigzagPath(savages.slice(0, unlocked + 1))
  return full.slice(2 * (unlocked - 1))
}
