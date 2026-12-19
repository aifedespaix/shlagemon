/**
 * Easter egg de l'Anneau du Cocu (non documenté dans les descriptions).
 *
 * - Joueur bourré + anneau porté : l'effet classique est remplacé par un coup
 *   critique garanti un coup sur deux (1er non, 2e oui, etc.).
 * - Joueur sobre + anneau porté : l'argent gagné par combat est triplé.
 */
export const CUCK_RING_ID = 'cuck-ring'
export const CUCK_RING_SOBER_MONEY_FACTOR = 3

/** Un joueur est « bourré » dès le palier 1 du bar. */
export function isCuckDrunk(drunkLevel: number): boolean {
  return drunkLevel > 0
}

/**
 * Avance le compteur d'attaques d'un Shlagémon et dit si ce coup est le
 * critique garanti (un coup sur deux, déterministe).
 */
export function nextCuckCrit(counters: WeakMap<object, number>, owner: object): boolean {
  const n = (counters.get(owner) ?? 0) + 1
  counters.set(owner, n)
  return n % 2 === 0
}

/** Argent d'un combat gagné, triplé si l'anneau est porté et qu'on est sobre. */
export function cuckMoneyReward(base: number, wearsRing: boolean, drunkLevel: number): number {
  return wearsRing && !isCuckDrunk(drunkLevel)
    ? base * CUCK_RING_SOBER_MONEY_FACTOR
    : base
}
