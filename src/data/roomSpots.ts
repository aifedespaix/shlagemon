/**
 * La chambre vue de face : la taille de chaque meuble (en unités de la scène) et
 * sa place d'origine. `x` va de 0 (gauche) à 1 (droite) ; `y` va de 0 à 1 dans
 * sa zone : le mur de haut en bas, le sol du fond vers l'avant.
 */
export type RoomZone = 'wall' | 'floor'

export interface RoomSpot {
  x: number
  y: number
  /** Meuble retourné, comme dans un miroir. */
  flip?: boolean
}

export interface RoomItem {
  id: string
  zone: RoomZone
  w: number
  h: number
  home: RoomSpot
}

export const roomItems: RoomItem[] = [
  {
    id: 'window',
    zone: 'wall',
    w: 92,
    h: 92,
    home: { x: 0.16, y: 0.5 },
  },
  {
    id: 'sign',
    zone: 'wall',
    w: 160,
    h: 66,
    home: { x: 0.5, y: 0.14 },
  },
  {
    id: 'shelf',
    zone: 'wall',
    w: 168,
    h: 90,
    home: { x: 0.52, y: 0.7 },
  },
  {
    id: 'poster',
    zone: 'wall',
    w: 70,
    h: 92,
    home: { x: 0.86, y: 0.62 },
  },
  {
    id: 'disco',
    zone: 'wall',
    w: 52,
    h: 58,
    home: { x: 0.86, y: 0 },
  },
  {
    id: 'bed',
    zone: 'floor',
    w: 176,
    h: 108,
    home: { x: 0.24, y: 0.42 },
  },
  {
    id: 'plant',
    zone: 'floor',
    w: 58,
    h: 98,
    home: { x: 0.54, y: 0.12 },
  },
  {
    id: 'lavalamp',
    zone: 'floor',
    w: 38,
    h: 82,
    home: { x: 0.52, y: 0.55 },
  },
  {
    id: 'toilet',
    zone: 'floor',
    w: 66,
    h: 86,
    home: { x: 0.7, y: 0.22 },
  },
  {
    id: 'slot',
    zone: 'floor',
    w: 70,
    h: 122,
    home: { x: 0.9, y: 0.32 },
  },
  {
    id: 'jacuzzi',
    zone: 'floor',
    w: 142,
    h: 76,
    home: { x: 0.72, y: 0.92 },
  },
  {
    id: 'pizza',
    zone: 'floor',
    w: 58,
    h: 30,
    home: { x: 0.38, y: 0.9 },
  },
]

/** Le lit, la fenêtre, la plaque et l'étagère sont toujours là. */
export const ROOM_FIXTURES = ['window', 'sign', 'shelf', 'bed']

export const roomItem = (id: string) => roomItems.find(item => item.id === id)

export function clampSpot(spot: RoomSpot): RoomSpot {
  const clamp = (n: number) => Number.isFinite(n)
    ? Math.round(Math.min(1, Math.max(0, n)) * 1000) / 1000
    : 0.5
  return {
    x: clamp(spot.x),
    y: clamp(spot.y),
    ...(spot.flip
      ? { flip: true }
      : {}),
  }
}
