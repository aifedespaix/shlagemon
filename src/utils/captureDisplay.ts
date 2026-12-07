/** Espace insécable. */
const NBSP = '\u00A0'

/** Palier de chance de capture : sert à teinter la barre (< 15 / 15–40 / ≥ 40 %). */
export type CaptureLevel = 'low' | 'mid' | 'high'

/** Chance (en %) à partir de laquelle la barre passe au palier moyen. */
export const CAPTURE_LEVEL_MID = 15
/** Chance (en %) à partir de laquelle la barre passe au palier haut. */
export const CAPTURE_LEVEL_HIGH = 40

/**
 * Palier d'affichage d'une chance de capture.
 *
 * @param chance - Chance totale en pourcentage (0–100).
 */
export function captureLevel(chance: number): CaptureLevel {
  if (chance >= CAPTURE_LEVEL_HIGH)
    return 'high'
  if (chance >= CAPTURE_LEVEL_MID)
    return 'mid'
  return 'low'
}

/**
 * Chance de capture arrondie, suivie d'une espace insécable puis de « % » :
 * le pourcentage ne peut jamais passer à la ligne seul.
 *
 * @param chance - Chance totale en pourcentage (0–100).
 */
export function formatChance(chance: number): string {
  const clamped = Math.max(0, Math.min(100, chance))
  return `${Math.round(clamped)}${NBSP}%`
}
