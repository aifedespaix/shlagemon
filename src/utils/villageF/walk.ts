/**
 * Les trajets du Shlagémon sur l'île : il suit les sentiers en pointillé
 * dessinés par Island.vue, en pourcentages de la carte, et se poste à côté
 * du lieu visé sans en cacher la pancarte.
 */
export type WalkSpot = 'plans' | 'training' | 'camp' | 'room' | 'pier'
export interface Point { x: number, y: number }

/** Une portion de sentier entre deux carrefours, courbe comme sur la carte. */
interface Trail { a: string, b: string, points: Point[] }

interface Isle {
  trails: Trail[]
  /** Où il se tient pour chaque lieu, et le carrefour d'où il y va. */
  stands: Record<WalkSpot, Point & { node: string }>
}

const p = (x: number, y: number): Point => ({ x, y })
/** Une courbe quadratique découpée en petits segments. */
function curve(from: Point, via: Point, to: Point, n = 8): Point[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n
    const u = 1 - t
    return p(u * u * from.x + 2 * u * t * via.x + t * t * to.x, u * u * from.y + 2 * u * t * via.y + t * t * to.y)
  })
}
const trail = (a: string, b: string, points: Point[]): Trail => ({ a, b, points })

export const ISLES: Record<'tall' | 'wide', Isle> = {
  tall: {
    trails: [
      trail('pier', 'camp', curve(p(25, 77), p(20, 66), p(26, 56))),
      trail('camp', 'plans', curve(p(26, 56), p(18, 38), p(26, 29))),
      trail('plans', 'training', curve(p(26, 29), p(50, 12), p(70, 34))),
      trail('training', 'room', curve(p(70, 34), p(86, 46), p(74, 64))),
      trail('camp', 'room', [
        p(26, 56),
        ...curve(p(34, 56), p(54, 54), p(68, 63)),
        p(74, 64),
      ]),
    ],
    stands: {
      pier: {
        ...p(46, 84),
        node: 'pier',
      },
      camp: {
        ...p(50, 57),
        node: 'camp',
      },
      plans: {
        ...p(56, 25),
        node: 'plans',
      },
      training: {
        ...p(50, 40),
        node: 'training',
      },
      room: {
        ...p(50, 70),
        node: 'room',
      },
    },
  },
  wide: {
    trails: [
      trail('pier', 'training', curve(p(12, 72), p(12, 54), p(15, 46))),
      trail('training', 'fork', curve(p(15, 46), p(20, 62), p(30, 80))),
      trail('fork', 'plans', curve(p(30, 80), p(40, 60), p(45, 42))),
      trail('plans', 'camp', curve(p(45, 42), p(58, 44), p(62, 78))),
      trail('camp', 'room', curve(p(62, 78), p(72, 80), p(74, 64))),
      trail('training', 'plans', [
        p(15, 46),
        ...curve(p(22, 44), p(34, 38), p(40, 42)),
        p(45, 42),
      ]),
    ],
    stands: {
      pier: {
        ...p(23, 85),
        node: 'pier',
      },
      training: {
        ...p(33, 55),
        node: 'training',
      },
      plans: {
        ...p(58, 37),
        node: 'plans',
      },
      camp: {
        ...p(71, 76),
        node: 'camp',
      },
      room: {
        ...p(72, 53),
        node: 'room',
      },
    },
  },
}

function span(points: Point[]) {
  return points.reduce((sum, q, i) => i
    ? sum + Math.hypot(q.x - points[i - 1].x, q.y - points[i - 1].y)
    : 0, 0)
}

/** Le plus court chemin de sentiers d'un carrefour à l'autre. */
function trails(isle: Isle, from: string, to: string): Point[] {
  const best = new Map<string, Point[]>([
    [from, []],
  ])
  const open = [from]
  while (open.length) {
    const node = open.shift()!
    for (const edge of isle.trails) {
      if (edge.a !== node && edge.b !== node)
        continue
      const next = edge.a === node
        ? edge.b
        : edge.a
      const leg = edge.a === node
        ? edge.points
        : edge.points.toReversed()
      const way = [
        ...best.get(node)!,
        ...leg,
      ]
      if (!best.has(next) || span(way) < span(best.get(next)!)) {
        best.set(next, way)
        open.push(next)
      }
    }
  }
  return best.get(to) ?? []
}

/** Le trajet d'un lieu à un autre : quitter le lieu, suivre les sentiers, se poster. */
export function walkRoute(layout: 'tall' | 'wide', from: WalkSpot, to: WalkSpot): Point[] {
  const isle = ISLES[layout]
  const a = isle.stands[from]
  const b = isle.stands[to]
  return from === to
    ? [b]
    : [
        a,
        ...trails(isle, a.node, b.node),
        b,
      ]
}
