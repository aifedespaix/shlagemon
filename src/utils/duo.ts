import { ANOMALY_MAX_RARITY, BASE_MAX_RARITY } from '~/constants/progression'

/**
 * Duo imposé : à partir de ce niveau de zone, un roi ne se combat plus avec un
 * seul Shlagémon. Un partenaire prend le relais quand le champion tombe.
 */
export const DUO_MIN_ZONE_LEVEL = 60
/** Niveau minimal du partenaire : au plus ce nombre de niveaux sous le dernier Shlagémon du roi. */
export const DUO_PARTNER_MAX_GAP = 10
/** Un Shlagémon de duo a une rareté entre (max trouvable - ceci) et (max trouvable + `DUO_RARITY_ABOVE`). */
export const DUO_RARITY_BELOW = 5
export const DUO_RARITY_ABOVE = 10

export function isDuoRequired(zoneMaxLevel: number, isKing: boolean): boolean {
  return isKing && zoneMaxLevel >= DUO_MIN_ZONE_LEVEL
}

/** Niveau minimal d'un partenaire face à une équipe de roi. */
export function duoMinPartnerLevel(enemyLevels: readonly number[]): number {
  if (!enemyLevels.length)
    return 1
  return Math.max(1, Math.max(...enemyLevels) - DUO_PARTNER_MAX_GAP)
}

/**
 * Rareté des Shlagémons d'un roi en duo : tirée à plat autour de la rareté
 * maximale que le joueur peut trouver à l'état de sa progression, un peu au-dessus
 * (jamais au-delà du plafond du jeu : 100, ou 200 une fois l'anomalie active).
 *
 * @param highestWildLevel - Niveau max de la zone sauvage la plus haute débloquée (= rareté max sauvage avant l'anomalie).
 * @param anomalyActive - L'anomalie est active : les sauvages montent jusqu'à 200.
 */
export function duoRarityRange(highestWildLevel: number, anomalyActive: boolean): { min: number, max: number } {
  const ceiling = anomalyActive ? ANOMALY_MAX_RARITY : BASE_MAX_RARITY
  const wildMax = anomalyActive
    ? ANOMALY_MAX_RARITY
    : Math.min(BASE_MAX_RARITY, Math.max(1, highestWildLevel))
  return {
    min: Math.max(1, Math.min(ceiling, wildMax - DUO_RARITY_BELOW)),
    max: Math.min(ceiling, wildMax + DUO_RARITY_ABOVE),
  }
}
