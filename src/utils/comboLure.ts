import type { Combo } from '~/data/combos'
import type { BaseShlagemon } from '~/type'

export interface LuredVisitor {
  base: BaseShlagemon
  shinyChance: number
}

/**
 * Tire le visiteur qu'un mélange actif attire à cette rencontre.
 *
 * @param active - Mélanges qui agissent.
 * @param reachable - Espèces des zones ouvertes au joueur.
 * @returns `null` si personne ne vient.
 */
export function rollLure(
  active: readonly Combo[],
  reachable: readonly BaseShlagemon[],
  random: () => number = Math.random,
): LuredVisitor | null {
  for (const { effects: { lure } } of active) {
    if (!lure || random() >= lure.chance)
      continue
    const pool = reachable.filter(base => base.types.some(type => (lure.types as readonly string[]).includes(type.id)))
    if (pool.length) {
      return {
        base: pool[Math.floor(random() * pool.length)],
        shinyChance: lure.shinyChance,
      }
    }
  }
  return null
}
