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

/**
 * Schlags purs moyens d'un combat sauvage d'anomalie (niveaux 1-200, moitié
 * ciblés sur le joueur, 0 sous le niveau 100) : environ 3, Fach'Hour et
 * embuscades comprises. Sert d'étalon aux dresseurs.
 */
export const WILD_AVG_SHLAGPUR = 3
/** Combats sauvages valus par Shlagémon d'un dresseur ordinaire (100 au minimum). */
export const TRAINER_FIGHTS_PER_MON = 40
export const TRAINER_MIN_FIGHTS = 100
/** Idem pour un roi de zone (300 au minimum). */
export const KING_FIGHTS_PER_MON = 100
export const KING_MIN_FIGHTS = 300

/**
 * Schlags purs offerts par un dresseur battu en anomalie : l'équivalent de
 * 100 combats sauvages et plus (ordinaire), 300 et plus (roi).
 *
 * @param teamSize - Nombre de Shlagémons de l'équipe adverse.
 * @param isKing - Roi de zone.
 * @param bonusPct - Bonus de Résistance, en %.
 */
export function shlagpurForTrainer(teamSize: number, isKing: boolean, bonusPct = 0): number {
  const fights = isKing
    ? Math.max(KING_MIN_FIGHTS, teamSize * KING_FIGHTS_PER_MON)
    : Math.max(TRAINER_MIN_FIGHTS, teamSize * TRAINER_FIGHTS_PER_MON)
  return Math.round(fights * WILD_AVG_SHLAGPUR * (1 + bonusPct / 100))
}
