/**
 * Duo imposé : à partir de ce niveau de zone, un roi ne se combat plus avec un
 * seul Shlagémon. Un partenaire prend le relais quand le champion tombe.
 */
export const DUO_MIN_ZONE_LEVEL = 60
/** Niveau minimal du partenaire : au plus ce nombre de niveaux sous le dernier Shlagémon du roi. */
export const DUO_PARTNER_MAX_GAP = 10

export function isDuoRequired(zoneMaxLevel: number, isKing: boolean): boolean {
  return isKing && zoneMaxLevel >= DUO_MIN_ZONE_LEVEL
}

/** Niveau minimal d'un partenaire face à une équipe de roi. */
export function duoMinPartnerLevel(enemyLevels: readonly number[]): number {
  if (!enemyLevels.length)
    return 1
  return Math.max(1, Math.max(...enemyLevels) - DUO_PARTNER_MAX_GAP)
}
