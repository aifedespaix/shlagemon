import { ANOMALY_MAX_LEVEL, ANOMALY_MAX_RARITY } from '~/constants/progression'
import { FACH_HOUR_MULTIPLIER } from '~/utils/fachHour'
import { ULTRA_SHLAGPUR_FACTOR } from '~/utils/ultra'

/** Niveau à partir duquel un Shlagémon vaincu rapporte des Schlags purs. */
export const SHLAGPUR_MIN_LEVEL = 100

/** Multiplicateur de la capture par rapport à la victoire. */
export const SHLAGPUR_CAPTURE_FACTOR = 6

/**
 * Schlags purs gagnés en battant un Shlagémon d'anomalie : de 1 (niveau 100)
 * à 8 (200/200), selon le produit niveau × rareté.
 *
 * @param lvl - Niveau de l'ennemi.
 * @param rarity - Rareté de l'ennemi.
 * @param bonusPct - Bonus de Résistance, en %.
 * @param fachHour - L'ennemi est du type de la Fach'Hour (×2).
 */
export function shlagpurForKill(lvl: number, rarity: number, bonusPct = 0, fachHour = false, ultra = false): number {
  if (lvl < SHLAGPUR_MIN_LEVEL)
    return 0
  const raw = Math.max(1, Math.round(8 * (lvl / ANOMALY_MAX_LEVEL) * (rarity / ANOMALY_MAX_RARITY)))
  return Math.max(1, Math.round(raw * (1 + bonusPct / 100) * (fachHour ? FACH_HOUR_MULTIPLIER : 1) * (ultra ? ULTRA_SHLAGPUR_FACTOR : 1)))
}

/** Schlags purs gagnés en capturant le Shlagémon (6 fois la victoire). */
export function shlagpurForCapture(lvl: number, rarity: number, bonusPct = 0, fachHour = false, ultra = false): number {
  const kill = shlagpurForKill(lvl, rarity, bonusPct, fachHour, ultra)
  return kill === 0
    ? 0
    : kill * SHLAGPUR_CAPTURE_FACTOR
}
