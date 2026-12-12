/**
 * XP : pénalité de sur-niveau, calculée sur l'écart avec l'adversaire vaincu.
 *
 * Jusqu'à `XP_FREE_GAP` niveaux d'avance, l'XP est pleine. Au-delà, elle est
 * divisée par deux à chaque niveau d'écart supplémentaire (plancher `XP_MIN_FACTOR`).
 * Le calcul se fait sur le niveau du bénéficiaire : un Shlagémon de bas niveau
 * qui profite du Multi-XP n'est jamais pénalisé par l'avance du Shlagémon principal.
 */
export const XP_FREE_GAP = 5
export const XP_MIN_FACTOR = 0.01

/** Multiplicateur d'XP (de `XP_MIN_FACTOR` à 1) pour un Shlagémon de ce niveau face à cet adversaire. */
export function xpPenaltyFactor(level: number, enemyLevel?: number): number {
  if (enemyLevel === undefined || !Number.isFinite(enemyLevel))
    return 1
  const over = level - enemyLevel - XP_FREE_GAP
  if (over <= 0)
    return 1
  return Math.max(XP_MIN_FACTOR, 0.5 ** over)
}
