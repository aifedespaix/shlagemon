import { ANOMALY_MAX_LEVEL, ANOMALY_MAX_RARITY, BASE_MAX_RARITY } from '~/constants/progression'

/** Part des rencontres tirées partout entre 1 et 200 (le reste vise le niveau du joueur). */
export const ANOMALY_WIDE_SHARE = 0.5
/** Fenêtre des rencontres « ciblées » autour du meilleur niveau du joueur. */
export const ANOMALY_TARGET_BELOW = 10
export const ANOMALY_TARGET_ABOVE = 50

/**
 * Niveau d'un Shlagémon sauvage pendant l'anomalie, dans n'importe quelle zone.
 *
 * Une rencontre sur deux est tirée uniformément entre 1 et 200 ; l'autre est
 * ciblée sur le meilleur niveau du joueur (de -10 à +50), pour qu'il y ait
 * toujours quelque chose d'intéressant à battre pendant la montée vers 200.
 *
 * @param bestLevel - Meilleur niveau possédé par le joueur.
 * @param rng - Générateur dans [0, 1[.
 */
export function rollAnomalyLevel(bestLevel: number, rng: () => number = Math.random): number {
  if (rng() < ANOMALY_WIDE_SHARE)
    return 1 + Math.floor(rng() * ANOMALY_MAX_LEVEL)
  const low = Math.max(1, Math.round(bestLevel) - ANOMALY_TARGET_BELOW)
  const high = Math.min(ANOMALY_MAX_LEVEL, Math.round(bestLevel) + ANOMALY_TARGET_ABOVE)
  return low + Math.floor(rng() * (Math.max(low, high) - low + 1))
}

/**
 * Rareté d'un sauvage pendant l'anomalie : uniforme entre 100 et 200
 * (courbe plate, contrairement à la courbe en x² d'avant l'anomalie).
 *
 * @param rng - Générateur dans [0, 1[.
 */
export function rollAnomalyRarity(rng: () => number = Math.random): number {
  return BASE_MAX_RARITY + Math.floor(rng() * (ANOMALY_MAX_RARITY - BASE_MAX_RARITY + 1))
}
