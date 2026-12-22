import * as THREE from 'three'

/** Durée du passage d'une escadrille, en secondes. */
export const SQUADRON_LIFE = 14

/** Place de chaque chasseur dans le V : écart latéral, hauteur, et retard sur le meneur (secondes). */
const FORMATION = [
  { side: 0, up: 0, lag: 0 },
  { side: -1, up: 1.5, lag: 0.35 },
  { side: 1, up: 1.5, lag: 0.35 },
  { side: -2, up: 3.5, lag: 0.7 },
  { side: 2, up: 3.5, lag: 0.7 },
]
export const SQUADRON_SIZE = FORMATION.length
const WING_GAP = 17

/** Trajectoires, écrites pour une arrivée par la droite : du lointain, un passage devant le joueur, une sortie de côté. */
const ROUTES = [
  [
    [60, 30, -460],
    [90, 18, -260],
    [40, -6, -135],
    [-30, 2, -110],
    [-95, 16, -135],
    [-230, 50, -200],
  ],
  [
    [-60, 10, -460],
    [15, -6, -350],
    [35, 4, -250],
    [5, 8, -170],
    [-25, -2, -128],
    [-90, 8, -128],
    [-230, 34, -185],
  ],
  [
    [0, 55, -460],
    [20, 30, -250],
    [55, -12, -140],
    [0, -18, -105],
    [-60, 14, -125],
    [-220, 60, -190],
  ],
]
export const SQUADRON_ROUTES = ROUTES.length

export interface SquadronPose {
  position: THREE.Vector3
  /** Direction du nez, de longueur 1. */
  heading: THREE.Vector3
  /** Inclinaison dans le virage, en radians. */
  roll: number
}

/** Retard d'un chasseur sur le meneur, en secondes. */
export function squadronLag(slot: number): number {
  return FORMATION[slot % SQUADRON_SIZE].lag
}

/**
 * Trajectoire commune d'une escadrille.
 *
 * @param route - Numéro de la trajectoire.
 * @param side - Côté d'arrivée : -1 gauche, 1 droite.
 * @param width - Largeur de l'écran par rapport à un écran large (1), pour rester visible sur téléphone.
 */
export function createSquadronPath(route: number, side: -1 | 1, width: number): THREE.CatmullRomCurve3 {
  return new THREE.CatmullRomCurve3(
    ROUTES[route % ROUTES.length].map(([x, y, z]) => new THREE.Vector3(x * side * width, y, z)),
    false,
    'centripetal',
  )
}

const UP = new THREE.Vector3(0, 1, 0)

/**
 * Position, direction et inclinaison d'un chasseur à un instant donné.
 *
 * @param path - Trajectoire de l'escadrille.
 * @param slot - Place dans la formation, 0 pour le meneur.
 * @param age - Temps de vol du chasseur, en secondes.
 * @param looseness - Relâchement de la formation : 0 serrée, 1 dispersée après des pertes.
 * @param width - Même largeur que pour la trajectoire.
 */
export function squadronPose(path: THREE.CatmullRomCurve3, slot: number, age: number, looseness: number, width: number): SquadronPose {
  const place = FORMATION[slot % SQUADRON_SIZE]
  const progress = THREE.MathUtils.clamp(age / SQUADRON_LIFE, 0, 1)
  const position = path.getPointAt(progress)
  const heading = path.getTangentAt(progress)
  const ahead = path.getTangentAt(Math.min(1, progress + 0.03))
  const right = new THREE.Vector3().crossVectors(heading, UP).normalize()
  const gap = WING_GAP * Math.max(0.6, width) * (1 + looseness * 0.7)
  position.addScaledVector(right, place.side * gap)
  position.y += place.up * (1 + looseness * 2) + Math.sin(age * 1.3 + slot * 1.9) * (0.8 + looseness * 3)
  // Virage à droite : l'aile droite descend.
  const turn = ahead.dot(right)
  return {
    position,
    heading,
    roll: THREE.MathUtils.clamp(-turn * 4, -1.15, 1.15),
  }
}
