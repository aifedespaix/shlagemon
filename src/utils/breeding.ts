/**
 * Utilitaires de l'élevage (centre d'élevage de Norman).
 *
 * Le prix d'un élevage se compte en victoires, pas en Shlagidolars bruts :
 * une victoire sauvage rapporte `2^(niveau max de la zone / 5)`, donc le prix
 * en argent suit la meilleure zone débloquée, exactement comme les implants de
 * la Giga-Usine. Un œuf coûte toujours le même effort, de l'arrivée au centre
 * (zone 65) jusqu'à la fin du jeu.
 */

/** Durée fixe d'un élevage, en millisecondes. */
export const BREEDING_DURATION_MS = 300_000

/** Victoires pour un œuf de rareté 1. */
export const BREEDING_MIN_WINS = 5

/** Victoires supplémentaires pour un œuf de rareté 100 (courbe cubique). */
export const BREEDING_EXTRA_WINS = 595

/**
 * Niveau max de la meilleure zone sauvage quand le village d'élevage s'ouvre
 * (niveau 60 : zone 60-65). Sert de repère quand le contexte du joueur est inconnu
 * (wiki du PC, tests).
 */
export const BREEDING_REFERENCE_WILD_LEVEL = 65

/** Rareté bornée à [1, 100] et arrondie. */
function clampRarity(rarity: number): number {
  return Math.min(100, Math.max(1, Math.round(rarity)))
}

/**
 * Argent rapporté par une victoire sauvage dans la meilleure zone débloquée.
 *
 * @param highestWildLevel - Niveau max de la meilleure zone sauvage débloquée.
 */
export function winValue(highestWildLevel: number): number {
  return 2 ** (Math.max(1, highestWildLevel) / 5)
}

/**
 * Nombre de victoires que coûte un élevage selon la rareté du parent.
 * Courbe cubique : 5 à la rareté 1, ~25 à 25, ~80 à 50, ~255 à 75, 600 à 100.
 *
 * @param rarity - Rareté du parent (et donc de l'œuf).
 */
export function breedingWins(rarity: number): number {
  const t = (clampRarity(rarity) - 1) / 99
  return Math.round(BREEDING_MIN_WINS + BREEDING_EXTRA_WINS * t ** 3)
}

/**
 * Prix d'un élevage en Shlagidolars.
 *
 * @param rarity - Rareté du parent.
 * @param highestWildLevel - Niveau max de la meilleure zone sauvage débloquée.
 */
export function breedingCost(
  rarity: number,
  highestWildLevel: number = BREEDING_REFERENCE_WILD_LEVEL,
): number {
  return Math.round(breedingWins(rarity) * winValue(highestWildLevel))
}
