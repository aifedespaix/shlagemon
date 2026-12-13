import { winValue } from './breeding'
/**
 * Utilitaires du dojo de Glandhi : prix et effet de l'entraînement.
 *
 * Chaque point de rareté dure 1 minute et coûte un nombre de victoires qui
 * grimpe avec la rareté déjà atteinte (2 victoires pour le 2e point, 60 pour
 * le 100e). Comme pour l'élevage, le prix en argent suit la meilleure zone
 * débloquée : monter un Shlagémon de 1 à 100 représente toujours le même
 * effort, quel que soit le moment où on le fait.
 */
import { baseStats, rarityBoost, statWithRarity } from './dexFactory'

/** Rareté maximale. */
export const MAX_RARITY = 100

/** Durée d'un point d'entraînement, en millisecondes. */
export const DOJO_POINT_DURATION_MS = 60_000

/** Victoires pour gagner un point à la rareté 1. */
export const DOJO_MIN_WINS_PER_POINT = 2

/** Victoires pour gagner un point à la rareté 99 : 30 fois le premier point. */
export const DOJO_MAX_WINS_PER_POINT = 60

/**
 * Niveau max de la meilleure zone sauvage quand le dojo s'ouvre (niveau 80 :
 * zone 80-85). Repère quand le contexte du joueur est inconnu.
 */
export const DOJO_REFERENCE_WILD_LEVEL = 85

/**
 * Victoires qu'il faut pour gagner le point suivant, à une rareté donnée.
 * Croissance exponentielle de 2 à 60 victoires.
 *
 * @param rarity - Rareté avant le point.
 */
export function dojoWinsForPoint(rarity: number): number {
  const r = Math.min(MAX_RARITY - 1, Math.max(1, rarity))
  const ratio = DOJO_MAX_WINS_PER_POINT / DOJO_MIN_WINS_PER_POINT
  return DOJO_MIN_WINS_PER_POINT * ratio ** ((r - 1) / (MAX_RARITY - 2))
}

/**
 * Victoires cumulées pour monter de `points` points depuis une rareté.
 *
 * @param rarity - Rareté de départ.
 * @param points - Nombre de points visés.
 */
export function dojoTrainingWins(rarity: number, points: number): number {
  const k = Math.max(0, Math.min(Math.round(points), MAX_RARITY - rarity))
  let total = 0
  for (let i = 0; i < k; i++)
    total += dojoWinsForPoint(rarity + i)
  return total
}

/**
 * Prix total d'un entraînement en Shlagidolars.
 *
 * @param rarity - Rareté de départ.
 * @param points - Nombre de points visés.
 * @param highestWildLevel - Niveau max de la meilleure zone sauvage débloquée.
 */
export function dojoCost(
  rarity: number,
  points: number,
  highestWildLevel: number = DOJO_REFERENCE_WILD_LEVEL,
): number {
  return Math.ceil(dojoTrainingWins(rarity, points) * winValue(highestWildLevel))
}

/** Durée d'un entraînement de `points` points, en millisecondes. */
export function dojoDurationMs(points: number): number {
  return Math.max(0, Math.round(points)) * DOJO_POINT_DURATION_MS
}

/** Statistiques de base affichées par le dojo, dans l'ordre. */
export const DOJO_STATS = ['hp', 'attack', 'defense', 'smelling'] as const
export type DojoStat = typeof DOJO_STATS[number]

/**
 * Statistiques de base à une rareté donnée (celles de la fiche, avant niveau).
 *
 * @param rarity - Rareté.
 */
export function statsAtRarity(rarity: number): Record<DojoStat, number> {
  return {
    hp: statWithRarity(baseStats.hp, rarity),
    attack: statWithRarity(baseStats.attack, rarity),
    defense: statWithRarity(baseStats.defense, rarity),
    smelling: statWithRarity(baseStats.smelling, rarity),
  }
}

/**
 * Bonus total de puissance donné par la rareté, en % (0 à rareté 1, 100 à 100).
 *
 * @param rarity - Rareté.
 */
export function rarityBonusPercent(rarity: number): number {
  return (rarityBoost(Math.min(MAX_RARITY, Math.max(1, rarity))) - 1) * 100
}
