import type { DexShlagemon } from '~/type/shlagemon'
import { ANOMALY_MAX_LEVEL, ANOMALY_MAX_RARITY } from '~/constants/progression'
import { applyCurrentStats, applyStats } from '~/utils/dexFactory'

/** Schlags purs : un ultra shiny rapporte cinq fois plus. */
export const ULTRA_SHLAGPUR_FACTOR = 5

/** Chance de base qu'une rencontre d'anomalie soit un ultra shiny (0,25 %). */
export const ULTRA_BASE_CHANCE = 0.0025

/** Multiplicateur de PV, d'attaque et de défense d'un ultra shiny sauvage. */
export const ULTRA_STAT_MULTIPLIER = 1.35

/** Chance qu'une rencontre chromatique de l'espace (labo) soit un ultra shiny : fixe, sans bonus. */
export const SPACE_ULTRA_CHANCE = 0.05

/** Transforme une rencontre en ultra shiny : mini-boss 200/200, un tiers plus costaud. */
export function makeUltra(mon: DexShlagemon) {
  mon.isUltra = true
  mon.lvl = ANOMALY_MAX_LEVEL
  mon.rarity = ANOMALY_MAX_RARITY
  mon.rarityFollowsLevel = false
  applyStats(mon)
  applyCurrentStats(mon)
  mon.hp = Math.round(mon.hp * ULTRA_STAT_MULTIPLIER)
  mon.attack = Math.round(mon.attack * ULTRA_STAT_MULTIPLIER)
  mon.defense = Math.round(mon.defense * ULTRA_STAT_MULTIPLIER)
  mon.hpCurrent = mon.hp
}

/**
 * Probabilité d'un ultra shiny à une rencontre : 0,25 % de base, qui double,
 * triple… à chaque palier de Résistance « ultra » (4 paliers : jusqu'à 1,25 %).
 *
 * @param steps - Paliers « ultra » atteints.
 */
export function ultraChance(steps: number): number {
  return ULTRA_BASE_CHANCE * (1 + Math.max(0, steps))
}
