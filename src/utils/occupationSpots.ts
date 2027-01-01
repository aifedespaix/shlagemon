import type { VillageZone } from '~/type'

type Spot = [lat: number, lng: number]

/** Places possibles autour du centre de la carte, [lat, lng]. */
const AROUND: Spot[] = [
  [18, 40],
  [-20, 14],
  [19, -6],
  [-23, -18],
  [12, -27],
  [31, 30],
  [-14, 42],
  [-34, 8],
  [2, -44],
  [32, 6],
  [-4, 26],
  [6, 14],
]

/** Où poser les fascistes et les affiches d'un village sans cacher ses bâtiments. */
export function occupationSpots(village: VillageZone) {
  const { lat, lng } = village.map.center
  const pois = Object.values(village.pois)
  const free: Spot[] = []
  for (const [dLat, dLng] of AROUND) {
    const spot: Spot = [lat + dLat, lng + dLng]
    const clear = pois.every(p => Math.hypot(p.position.lat - spot[0], p.position.lng - spot[1]) > 17)
      && free.every(f => Math.hypot(f[0] - spot[0], f[1] - spot[1]) > 19)
    if (clear)
      free.push(spot)
  }
  return {
    thugs: free.slice(0, 3),
    posters: free.slice(3, 6),
  }
}
