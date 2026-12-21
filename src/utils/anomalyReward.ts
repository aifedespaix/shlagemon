import { ANOMALY_MAX_LEVEL, ANOMALY_MAX_RARITY } from '~/constants/progression'
import { FACH_HOUR_MULTIPLIER } from '~/utils/fachHour'
import { ULTRA_SHLAGPUR_FACTOR } from '~/utils/ultra'

/** Niveau à partir duquel un Shlagémon vaincu rapporte des Schlags purs. */
export const SHLAGPUR_MIN_LEVEL = 100

/** Multiplicateur de la capture par rapport à la victoire. */
export const SHLAGPUR_CAPTURE_FACTOR = 6

/** Schlags purs d'une victoire sur un 200/200 (le plafond de la courbe). */
export const SHLAGPUR_KILL_MAX = 40

/**
 * Raideur de la courbe : la récompense est divisée par e tous les
 * `SHLAGPUR_LEVEL_DECAY` niveaux sous le 200. 199 vaut ≈ 93 %, 190 ≈ 49 %,
 * 180 ≈ 24 %, 170 ≈ 12 %.
 */
export const SHLAGPUR_LEVEL_DECAY = 14

/** Part de la récompense maximale due au seul niveau (1 à 200, exponentielle). */
export function shlagpurLevelFactor(lvl: number): number {
  return Math.exp(-(ANOMALY_MAX_LEVEL - Math.min(lvl, ANOMALY_MAX_LEVEL)) / SHLAGPUR_LEVEL_DECAY)
}

/** Multiplicateur de base de la « Maîtrise de l'espace » (aucune collection). */
export const SPACE_MASTERY_BASE = 4
/** Part du multiplicateur apportée par la collection complète (par paliers de 10 %). */
export const SPACE_MASTERY_CAUGHT_MAX = 3
/** Bonus par Shlagémon 200/200, et nombre de maxés au-delà duquel il ne monte plus. */
export const SPACE_MASTERY_PER_MAXED = 0.1
export const SPACE_MASTERY_MAXED_CAP = 50
/** Part du bonus de maîtrise qui s'applique aussi aux victoires (le reste est pour la capture). */
export const SPACE_MASTERY_KILL_SHARE = 0.25

/**
 * Maîtrise de l'espace : multiplicateur des Schlags purs de capture en anomalie,
 * qui monte avec la collection. De ×4 (rien) à ×12 (tout capturé, 50 maxés),
 * calé pour qu'un Croa réglé 195+ rembourse ses Master Shlagéballs.
 *
 * @param caught - Espèces possédées.
 * @param total - Espèces du jeu.
 * @param maxed - Shlagémons 200/200.
 */
export function spaceMastery(caught: number, total: number, maxed: number): number {
  const share = total > 0
    ? Math.min(1, Math.max(0, caught / total))
    : 0
  const steps = Math.floor(share * 10) / 10
  const m = Math.min(SPACE_MASTERY_MAXED_CAP, Math.max(0, maxed))
  return SPACE_MASTERY_BASE + SPACE_MASTERY_CAUGHT_MAX * steps + SPACE_MASTERY_PER_MAXED * m
}

/** Part de la maîtrise appliquée à une victoire. */
export function masteryKillFactor(mastery: number): number {
  return 1 + (Math.max(1, mastery) - 1) * SPACE_MASTERY_KILL_SHARE
}

/**
 * Schlags purs gagnés en battant un Shlagémon d'anomalie : de 1 (niveau 100
 * à 150) jusqu'à 40 (200/200). Le niveau compte de façon exponentielle, la
 * rareté de façon linéaire, pour obliger à posséder des Shlagémons forts.
 *
 * @param lvl - Niveau de l'ennemi.
 * @param rarity - Rareté de l'ennemi.
 * @param bonusPct - Bonus de Résistance, en %.
 * @param fachHour - L'ennemi est du type de la Fach'Hour (×2).
 */
export function shlagpurForKill(lvl: number, rarity: number, bonusPct = 0, fachHour = false, ultra = false, mastery = 1): number {
  const base = shlagpurBase(lvl, rarity, bonusPct, fachHour, ultra)
  return base === 0
    ? 0
    : Math.max(1, Math.round(base * masteryKillFactor(mastery)))
}

function shlagpurBase(lvl: number, rarity: number, bonusPct: number, fachHour: boolean, ultra: boolean): number {
  if (lvl < SHLAGPUR_MIN_LEVEL)
    return 0
  const raw = Math.max(1, Math.round(SHLAGPUR_KILL_MAX * shlagpurLevelFactor(lvl) * (rarity / ANOMALY_MAX_RARITY)))
  return Math.max(1, Math.round(raw * (1 + bonusPct / 100) * (fachHour ? FACH_HOUR_MULTIPLIER : 1) * (ultra ? ULTRA_SHLAGPUR_FACTOR : 1)))
}

/** Schlags purs gagnés en capturant le Shlagémon (6 fois la victoire, fois la maîtrise de l'espace). */
export function shlagpurForCapture(lvl: number, rarity: number, bonusPct = 0, fachHour = false, ultra = false, mastery = 1): number {
  const kill = shlagpurBase(lvl, rarity, bonusPct, fachHour, ultra)
  return kill === 0
    ? 0
    : Math.round(kill * SHLAGPUR_CAPTURE_FACTOR * Math.max(1, mastery))
}

/**
 * Étalon des dresseurs : valeur historique d'un combat sauvage (≈ 3), volontairement
 * non indexée sur la courbe exponentielle des sauvages pour ne pas gonfler les
 * récompenses de dresseurs et de rois.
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
