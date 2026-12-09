/**
 * Soin partiel accordé au niveau gagné, contre les dresseurs et à l'arène.
 * Contre les Shlagémons sauvages, le comportement historique (soin complet) ne change pas.
 */

/** Part des PV max rendue par niveau gagné (en %). */
export const LEVEL_UP_HEAL_PERCENT_PER_LEVEL = 25

/** Plafond cumulé du soin de niveau sur un même combat (en % des PV max). */
export const LEVEL_UP_HEAL_CAP_PERCENT = 50

export interface LevelUpHealInput {
  /** Niveaux gagnés par ce gain d'XP. */
  levelsGained: number
  maxHp: number
  hpCurrent: number
  /** Part des PV max déjà rendue au cours du combat (en %). */
  usedPercent: number
}

export interface LevelUpHealResult {
  /** PV réellement rendus (jamais au-delà des PV max). */
  amount: number
  /** Nouveau cumul du combat (en %). */
  usedPercent: number
}

/**
 * Calcule le soin de niveau : 25 % des PV max par niveau gagné, au plus 50 % des
 * PV max au total sur le combat, sans jamais dépasser les PV max.
 */
export function levelUpHeal(input: LevelUpHealInput): LevelUpHealResult {
  const { levelsGained, maxHp, hpCurrent, usedPercent } = input
  const budget = Math.max(0, LEVEL_UP_HEAL_CAP_PERCENT - usedPercent)
  const percent = Math.min(Math.max(0, levelsGained) * LEVEL_UP_HEAL_PERCENT_PER_LEVEL, budget)
  if (percent <= 0 || maxHp <= 0)
    return { amount: 0, usedPercent }
  const wanted = Math.round(maxHp * percent / 100)
  const amount = Math.max(0, Math.min(wanted, maxHp - hpCurrent))
  return { amount, usedPercent: usedPercent + percent }
}
