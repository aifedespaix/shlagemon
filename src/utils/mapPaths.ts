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
