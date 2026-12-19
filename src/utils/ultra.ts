/** Schlags purs : un ultra shiny rapporte cinq fois plus. */
export const ULTRA_SHLAGPUR_FACTOR = 5

/** Chance de base qu'une rencontre d'anomalie soit un ultra shiny (0,25 %). */
export const ULTRA_BASE_CHANCE = 0.0025

/** Multiplicateur de PV, d'attaque et de défense d'un ultra shiny sauvage. */
export const ULTRA_STAT_MULTIPLIER = 1.35

/**
 * Probabilité d'un ultra shiny à une rencontre : 0,25 % de base, qui double,
 * triple… à chaque palier de Résistance « ultra » (4 paliers : jusqu'à 1,25 %).
 *
 * @param steps - Paliers « ultra » atteints.
 */
export function ultraChance(steps: number): number {
  return ULTRA_BASE_CHANCE * (1 + Math.max(0, steps))
}
