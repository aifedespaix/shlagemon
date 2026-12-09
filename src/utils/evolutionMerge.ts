import type { DexShlagemon } from '~/type'
import { IMPLANT_IDS } from '~/utils/implants'

/**
 * Ce que donne la fusion quand une évolution vise une espèce déjà possédée.
 * Miroir de `applyEvolution` (stores/shlagedex.ts) : le Shlagémon déjà possédé
 * reste, celui qui évolue disparaît après lui avoir transmis le meilleur.
 */
export interface EvolutionMergePreview {
  /** Niveau final (le plus haut des deux). */
  lvl: number
  /** Rareté finale (la plus haute des deux). */
  rarity: number
  /** Vrai si l'un des deux est shiny : le résultat l'est. */
  shiny: boolean
  /** Vrai si l'un des deux a des implants : on garde le niveau le plus haut de chacun. */
  implants: boolean
  /** Vrai si l'un des deux a des espèces battues : elles sont cumulées. */
  defeatedSpecies: boolean
  /**
   * `moves` : l'objet de celui qui évolue passe sur l'existant ;
   * `swap` : idem, et l'objet que tenait l'existant retourne au sac ;
   * `keep` : l'existant garde le sien ; `none` : aucun objet.
   */
  heldItem: 'moves' | 'swap' | 'keep' | 'none'
}

export function findOwnedEvolution(
  mon: DexShlagemon,
  toId: string,
  all: DexShlagemon[],
): DexShlagemon | null {
  return all.find(m => m.base.id === toId && m.id !== mon.id) ?? null
}

export function evolutionMergePreview(mon: DexShlagemon, existing: DexShlagemon): EvolutionMergePreview {
  const hasImplants = (m: DexShlagemon) => IMPLANT_IDS.some(id => (m.implants?.[id] ?? 0) > 0)
  let heldItem: EvolutionMergePreview['heldItem'] = 'none'
  if (mon.heldItemId)
    heldItem = existing.heldItemId ? 'swap' : 'moves'
  else if (existing.heldItemId)
    heldItem = 'keep'
  return {
    lvl: Math.max(mon.lvl, existing.lvl),
    rarity: Math.max(mon.rarity, existing.rarity),
    shiny: !!(mon.isShiny || existing.isShiny),
    implants: hasImplants(mon) || hasImplants(existing),
    defeatedSpecies: !!(mon.defeatedSpecies?.length || existing.defeatedSpecies?.length),
    heldItem,
  }
}
