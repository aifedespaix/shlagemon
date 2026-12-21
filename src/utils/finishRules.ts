import type { DexShlagemon } from '~/type/shlagemon'

/**
 * Règles de rangement : un Shlagémon est proposé « Terminé » quand TOUTES les
 * conditions cochées sont remplies (plus aucun objectif à poursuivre).
 */
export interface FinishRules {
  /** Dernière forme de sa lignée (aucune évolution possible). */
  finalForm: boolean
  /** Niveau maximum atteint (200 pendant l'anomalie). */
  maxLevel: boolean
  /** Rareté maximale atteinte (200 pendant l'anomalie). */
  maxRarity: boolean
  /** Doit être shiny (sinon c'est encore un objectif). */
  needShiny: boolean
  /** Doit être ultra shiny (n'a de sens que pendant l'anomalie). */
  needUltra: boolean
}

export interface FinishLimits {
  maxLevel: number
  maxRarity: number
  /** L'anomalie est active : l'ultra shiny devient un objectif. */
  anomaly: boolean
}

export const DEFAULT_FINISH_RULES: Readonly<FinishRules> = {
  finalForm: true,
  maxLevel: true,
  maxRarity: true,
  needShiny: false,
  needUltra: false,
}

export function isFinalForm(mon: DexShlagemon): boolean {
  return !mon.base.evolution && !(mon.base.evolutions?.length)
}

/** Vrai si le Shlagémon remplit toutes les règles cochées (au moins une règle doit être cochée). */
export function meetsFinishRules(mon: DexShlagemon, rules: FinishRules, limits: FinishLimits): boolean {
  if (!Object.values(rules).some(Boolean))
    return false
  if (rules.finalForm && !isFinalForm(mon))
    return false
  if (rules.maxLevel && mon.lvl < limits.maxLevel)
    return false
  if (rules.maxRarity && mon.rarity < limits.maxRarity)
    return false
  if (rules.needShiny && !mon.isShiny)
    return false
  if (rules.needUltra && limits.anomaly && !mon.isUltra)
    return false
  return true
}
