/**
 * Implants cybernétiques de la Giga-Usine d'Étron Muscle.
 *
 * Puits d'argent sans fin pour la fin de jeu : chaque Shlagémon peut recevoir
 * quatre implants, montés niveau par niveau, sans plafond. Le prix grimpe de
 * 15 % à chaque niveau alors que le bonus, lui, reste linéaire (attaque,
 * défense, PV) ou tend vers un plafond (critique) : la puissance ne peut pas
 * exploser, seul le coût le fait.
 *
 * Aucun implant ne touche à l'argent ni à l'XP, sinon l'usine se paierait
 * toute seule.
 */

/** Identifiants des implants, dans l'ordre d'affichage. */
export const IMPLANT_IDS = [
  'attack',
  'defense',
  'vitality',
  'crit',
] as const
export type ImplantId = typeof IMPLANT_IDS[number]

/** Niveaux d'implants d'un Shlagémon (absent = niveau 0). */
export type ImplantLevels = Partial<Record<ImplantId, number>>

/** Prix du premier niveau : environ une victoire en zone 99. */
export const IMPLANT_BASE_COST = 1_000_000
/** Hausse du prix à chaque niveau. */
export const IMPLANT_COST_GROWTH = 1.15
/** Bonus d'attaque, de défense ou de PV par niveau, en %. */
export const IMPLANT_STAT_PERCENT = 3
/** Chance de coup critique sans implant (celle de tous les combats). */
export const BASE_CRIT_CHANCE = 1 / 50
/** Plafond jamais atteint de la chance de critique. */
export const MAX_CRIT_CHANCE = 0.3
/** Part de l'écart au plafond que chaque niveau de puce ne comble pas. */
const CRIT_DECAY = 0.95
/** Garde-fou des achats en lot : au-delà, le prix dépasse tout budget. */
const MAX_BATCH = 1000

/**
 * Prix d'un niveau d'implant.
 *
 * @param level - Niveau actuel de l'implant (0 pour le premier achat).
 * @returns Prix du niveau suivant, en Shlagidolars.
 */
export function implantCost(level: number): number {
  return Math.ceil(IMPLANT_BASE_COST * IMPLANT_COST_GROWTH ** Math.max(0, level))
}

/**
 * Prix cumulé de plusieurs niveaux d'affilée.
 *
 * @param level - Niveau actuel de l'implant.
 * @param count - Nombre de niveaux achetés.
 */
export function implantBatchCost(level: number, count: number): number {
  let total = 0
  for (let i = 0; i < count; i++)
    total += implantCost(level + i)
  return total
}

/**
 * Nombre de niveaux qu'un budget permet d'acheter d'affilée, et leur prix.
 *
 * @param level - Niveau actuel de l'implant.
 * @param budget - Argent disponible.
 */
export function maxAffordable(level: number, budget: number): { count: number, cost: number } {
  let count = 0
  let cost = 0
  while (count < MAX_BATCH) {
    const next = implantCost(level + count)
    if (cost + next > budget)
      break
    cost += next
    count++
  }
  return { count, cost }
}

/**
 * Bonus en % d'un implant de stat (attaque, défense ou PV).
 *
 * @param level - Niveau de l'implant.
 */
export function implantStatPercent(level: number | undefined): number {
  return Math.max(0, level ?? 0) * IMPLANT_STAT_PERCENT
}

/**
 * Chance de coup critique donnée par la puce Neuralienk.
 * Chaque niveau comble 5 % de l'écart restant jusqu'au plafond de 30 %.
 *
 * @param level - Niveau de la puce.
 * @returns Probabilité entre 0 et 1.
 */
export function implantCritChance(level: number | undefined): number {
  const lvl = Math.max(0, level ?? 0)
  return MAX_CRIT_CHANCE - (MAX_CRIT_CHANCE - BASE_CRIT_CHANCE) * CRIT_DECAY ** lvl
}

/**
 * Effet affiché d'un implant à un niveau donné : % de bonus pour les stats,
 * % de chance de critique pour la puce.
 *
 * @param id - Implant.
 * @param level - Niveau de l'implant.
 */
export function implantEffect(id: ImplantId, level: number): number {
  return id === 'crit'
    ? implantCritChance(level) * 100
    : implantStatPercent(level)
}

/**
 * Total des niveaux d'implants d'un Shlagémon (affiché sur sa fiche).
 *
 * @param implants - Niveaux d'implants du Shlagémon.
 */
export function implantTotal(implants: ImplantLevels | undefined): number {
  if (!implants)
    return 0
  return IMPLANT_IDS.reduce((sum, id) => sum + Math.max(0, implants[id] ?? 0), 0)
}

/**
 * Fusionne les implants de deux fiches du même Shlagémon (évolution vers une
 * espèce déjà possédée) : on garde le meilleur niveau de chaque implant, pour
 * que le joueur ne perde jamais ce qu'il a payé.
 */
export function mergeImplants(a: ImplantLevels | undefined, b: ImplantLevels | undefined): ImplantLevels | undefined {
  if (!a && !b)
    return undefined
  const merged: ImplantLevels = {}
  for (const id of IMPLANT_IDS) {
    const level = Math.max(a?.[id] ?? 0, b?.[id] ?? 0)
    if (level > 0)
      merged[id] = level
  }
  return merged
}

/**
 * Nombre de victoires dans la meilleure zone sauvage débloquée qu'il faut pour
 * payer une somme : un repère concret, affiché à côté de chaque prix.
 * Une victoire rapporte `2^(niveau max de la zone / 5)` (voir `zone.rewardMultiplier`).
 *
 * @param cost - Somme à payer.
 * @param highestWildLevel - Niveau max de la meilleure zone sauvage débloquée.
 */
export function winsToAfford(cost: number, highestWildLevel: number): number {
  const perWin = 2 ** (Math.max(1, highestWildLevel) / 5)
  return Math.max(1, Math.ceil(cost / perWin))
}
