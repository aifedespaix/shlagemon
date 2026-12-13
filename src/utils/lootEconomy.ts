import type { LootContext } from '~/type/lootbox'

/** Shlagpurs gagnés par minute de laboratoire (tirs sur astéroïdes, estimation à ~1 tir/s). */
export const SHLAGPUR_PER_MINUTE = 60

/** Plancher des Shlagédiamonds de référence : un roi rapporte au moins ça. */
const MIN_DIAMONDS_PER_KING = 3

/**
 * Shlagidollars d'une victoire en zone sauvage de niveau max `maxLevel`
 * (même formule que `zone.rewardMultiplier`).
 */
export function dollarsPerWin(maxLevel: number): number {
  return 2 ** (Math.max(1, maxLevel) / 5)
}

/** Récompense en Shlagédiamonds du roi d'une zone de niveau max `maxLevel`. */
export function diamondsPerKing(maxLevel: number): number {
  return Math.max(MIN_DIAMONDS_PER_KING, maxLevel)
}

/**
 * Un montant de monnaie indexé sur l'économie du joueur.
 * @param unit Valeur d'une unité de référence (une victoire, une minute, un roi).
 * @param range Bornes en nombre d'unités (ex. `[0.4, 0.8]` rois).
 * @param min Plancher du montant, pour que le début de partie reste lisible.
 */
export function scaledRange(unit: number, range: readonly [number, number], min = 1): [number, number] {
  const lo = Math.max(min, Math.round(unit * range[0]))
  // Quand le plancher s'applique, la fourchette garde un peu de jeu (+50 %).
  const hi = Math.max(Math.ceil(lo * 1.5), Math.round(unit * range[1]))
  return [lo, hi]
}

/** Contexte d'un joueur qui débute : palier 0 partout, rien débloqué. */
export const freshLootContext: LootContext = {
  floors: {},
  dollarsPerWin: dollarsPerWin(1),
  diamondsPerKing: diamondsPerKing(1),
  shlagpurPerMinute: 0,
  owned: new Set(),
}
