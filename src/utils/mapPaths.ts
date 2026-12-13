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

const EPS = 1e-6

function samePoint(a: PathPoint, b: PathPoint): boolean {
  return Math.abs(a[0] - b[0]) < EPS && Math.abs(a[1] - b[1]) < EPS
}

function pointKey(p: PathPoint): string {
  return `${Math.round(p[0] / EPS)}|${Math.round(p[1] / EPS)}`
}

/**
 * Shortest walk between two wild zones over the roads the map really draws.
 * The yellow zigzag doubles back on itself, so its branches cross and overlap:
 * walking the zones in order is often much longer than cutting across.
 * Every segment is split where it meets another one (crossing, junction, overlap),
 * then Dijkstra runs on the resulting graph. Only the road up to the farthest
 * of the two zones is used, so no locked zone is ever crossed.
 *
 * @param savages - Every wild zone, in order.
 * @param from - Index of the departure zone in `savages`.
 * @param to - Index of the arrival zone in `savages`.
 * @returns Corner points from the departure zone to the arrival zone.
 */
export function buildShortestWildPath(savages: Zone[], from: number, to: number): PathPoint[] {
  const lo = Math.min(from, to)
  const hi = Math.max(from, to)
  const zigzag = buildZigzagPath(savages.slice(0, hi + 1))
  const start = zigzag[2 * from]
  const end = zigzag[2 * to]
  const walk = (a: number, b: number) => zigzag.slice(2 * a, 2 * b + 1)
  if (from === to || !start || !end)
    return [start ?? [0, 0]]
  const chain = () => (from <= to
    ? walk(lo, hi)
    : walk(lo, hi).reverse())

  // Axis-aligned segments of the road.
  const segs: [PathPoint, PathPoint][] = []
  for (let i = 0; i < zigzag.length - 1; i++) {
    if (!samePoint(zigzag[i], zigzag[i + 1]))
      segs.push([zigzag[i], zigzag[i + 1]])
  }
  const isHorizontal = (s: [PathPoint, PathPoint]) => Math.abs(s[0][0] - s[1][0]) < EPS
  const within = (v: number, a: number, b: number) => v >= Math.min(a, b) - EPS && v <= Math.max(a, b) + EPS

  // Nodes: corners plus every crossing between a horizontal and a vertical segment.
  const nodes = new Map<string, PathPoint>()
  const addNode = (p: PathPoint) => nodes.set(pointKey(p), p)
  zigzag.forEach(addNode)
  for (const s of segs) {
    for (const t of segs) {
      if (isHorizontal(s) && !isHorizontal(t)) {
        const x: PathPoint = [s[0][0], t[0][1]]
        if (within(x[1], s[0][1], s[1][1]) && within(x[0], t[0][0], t[1][0]))
          addNode(x)
      }
    }
  }

  // Edges: each segment cut at the nodes that lie on it.
  const edges = new Map<string, { to: string, w: number }[]>()
  const link = (a: PathPoint, b: PathPoint) => {
    const w = Math.hypot(a[0] - b[0], a[1] - b[1])
    const ka = pointKey(a)
    const kb = pointKey(b)
    if (ka === kb)
      return
    edges.set(ka, [
      ...(edges.get(ka) ?? []),
      { to: kb, w },
    ])
    edges.set(kb, [
      ...(edges.get(kb) ?? []),
      { to: ka, w },
    ])
  }
  for (const s of segs) {
    const along = isHorizontal(s)
      ? 1
      : 0
    const on = [
      ...nodes.values(),
    ]
      .filter(p => (isHorizontal(s)
        ? Math.abs(p[0] - s[0][0]) < EPS
        : Math.abs(p[1] - s[0][1]) < EPS) && within(p[along], s[0][along], s[1][along]))
      .sort((p, q) => Math.abs(p[along] - s[0][along]) - Math.abs(q[along] - s[0][along]))
    for (let i = 0; i < on.length - 1; i++)
      link(on[i], on[i + 1])
  }

  // Dijkstra (the graph is tiny).
  const startKey = pointKey(start)
  const endKey = pointKey(end)
  const dist = new Map<string, number>([
    [startKey, 0],
  ])
  const prev = new Map<string, string>()
  const done = new Set<string>()
  while (true) {
    let u: string | null = null
    for (const [k, d] of dist) {
      if (!done.has(k) && (u === null || d < dist.get(u)!))
        u = k
    }
    if (u === null || u === endKey)
      break
    done.add(u)
    for (const e of edges.get(u) ?? []) {
      const nd = dist.get(u)! + e.w
      if (nd < (dist.get(e.to) ?? Infinity) - 1e-9) {
        dist.set(e.to, nd)
        prev.set(e.to, u)
      }
    }
  }
  if (!dist.has(endKey))
    return chain()
  const route: PathPoint[] = []
  for (let k: string | undefined = endKey; k !== undefined; k = prev.get(k))
    route.unshift(nodes.get(k)!)

  // Drop the points that sit in the middle of a straight line.
  return route.filter((p, i) => {
    if (i === 0 || i === route.length - 1)
      return true
    const a = route[i - 1]
    const b = route[i + 1]
    return !((Math.abs(a[0] - p[0]) < EPS && Math.abs(p[0] - b[0]) < EPS)
      || (Math.abs(a[1] - p[1]) < EPS && Math.abs(p[1] - b[1]) < EPS))
  })
}
