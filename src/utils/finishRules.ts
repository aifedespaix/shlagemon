import type { DexShlagemon } from '~/type/shlagemon'
import { hasShiny } from '~/utils/shiny'

/**
 * Règles de rangement : un Shlagémon est proposé « Terminé » quand TOUTES les
 * conditions cochées sont remplies (plus aucun objectif à poursuivre).
 */
export interface FinishRules {
  /** Plus d'évolution à obtenir : toutes les formes suivantes sont possédées. */
  lineageComplete: boolean
  /** Niveau maximum atteint (200 pendant l'anomalie). */
  maxLevel: boolean
  /** Rareté maximale atteinte (200 pendant l'anomalie). */
  maxRarity: boolean
  /** Après l'anomalie : niveau 200 atteint (en plus ou à la place du niveau 100). */
  anomalyLevel?: boolean
  /** Après l'anomalie : rareté 200 atteinte. */
  anomalyRarity?: boolean
  /** Doit être shiny (sinon c'est encore un objectif). */
  needShiny: boolean
  /** Doit être ultra shiny (n'a de sens que pendant l'anomalie). */
  needUltra: boolean
}

export interface FinishLimits {
  /** Plafonds du jeu de base (100). */
  maxLevel: number
  maxRarity: number
  /** Plafonds de l'anomalie (200). */
  anomalyMaxLevel: number
  anomalyMaxRarity: number
  /** L'anomalie est active : l'ultra shiny devient un objectif. */
  anomaly: boolean
  /** Toutes les évolutions suivantes de ce Shlagémon sont possédées (les précédentes importent peu). */
  isLineageDone?: (mon: DexShlagemon) => boolean
}

export const DEFAULT_FINISH_RULES: Readonly<FinishRules> = {
  lineageComplete: true,
  maxLevel: false,
  maxRarity: false,
  needShiny: false,
  needUltra: false,
  anomalyLevel: false,
  anomalyRarity: false,
}

export function isFinalForm(mon: DexShlagemon): boolean {
  return !mon.base.evolution && !(mon.base.evolutions?.length)
}

/** Vrai si le Shlagémon remplit toutes les règles cochées (au moins une règle doit être cochée). */
export function meetsFinishRules(mon: DexShlagemon, rules: FinishRules, limits: FinishLimits): boolean {
  if (!Object.values(rules).some(Boolean))
    return false
  if (rules.lineageComplete && !(limits.isLineageDone?.(mon) ?? false))
    return false
  if (rules.maxLevel && mon.lvl < limits.maxLevel)
    return false
  if (rules.maxRarity && mon.rarity < limits.maxRarity)
    return false
  if (rules.anomalyLevel && mon.lvl < limits.anomalyMaxLevel)
    return false
  if (rules.anomalyRarity && mon.rarity < limits.anomalyMaxRarity)
    return false
  if (rules.needShiny && !hasShiny(mon))
    return false
  if (rules.needUltra && limits.anomaly && !mon.isUltra)
    return false
  return true
}
