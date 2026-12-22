/**
 * Spécialisations de la ceinture de l'espace : une seule branche active à la
 * fois, débloquée au niveau 5 (rang 1) et renforcée au niveau 10 (rang 2).
 */
export type BeltSpecId = 'hunter' | 'thrifty' | 'tracker'

export const BELT_SPEC_IDS: readonly BeltSpecId[] = ['hunter', 'thrifty', 'tracker']

/** Niveaux de ceinture qui donnent le rang 1 puis le rang 2 d'une spécialisation. */
export const BELT_SPEC_LEVELS = [5, 10] as const

/** Coût en Schlags purs pour changer de branche (le premier choix est gratuit). */
export const BELT_RESPEC_COST = 1500

/** Effet par rang (index 0 = rang 1, index 1 = rang 2). */
export const BELT_SPEC_EFFECTS = {
  /** Multiplicateur de la chance d'ultra shiny à la rencontre. */
  hunter: [1.25, 1.5],
  /** Chance (%) de récupérer une Master Shlagéball ratée. */
  thrifty: [15, 30],
  /** Remise supplémentaire (%) sur la Master du magasin. */
  tracker: [10, 20],
} as const satisfies Record<BeltSpecId, readonly [number, number]>

/** Ténacité : points de chance gagnés par lancer de Master raté sur le même ennemi… */
export const BELT_TENACITY_STEP = 0.5
/** … jusqu'à ce nombre de lancers ratés (soit +2,5 points au plus). */
export const BELT_TENACITY_MAX_FAILS = 5

/**
 * Garantie anti-malchance : le Nᵉ lancer de Master sur le même ennemi réussit à
 * coup sûr. Elle ne demande pas la ceinture.
 */
export const MASTER_PITY_THROWS = 10

/** Rang (0 à 2) d'une spécialisation selon le niveau de ceinture. */
export function beltSpecRank(level: number): 0 | 1 | 2 {
  return level >= BELT_SPEC_LEVELS[1]
    ? 2
    : level >= BELT_SPEC_LEVELS[0]
      ? 1
      : 0
}

/** Valeur de l'effet d'une branche à un rang donné (0 sans rang). */
export function beltSpecValue(spec: BeltSpecId | null, rank: number): number {
  if (!spec || rank <= 0) {
    return spec === 'hunter'
      ? 1
      : 0
  }
  return BELT_SPEC_EFFECTS[spec][Math.min(2, rank) - 1]
}

/** Points de ténacité après `fails` lancers ratés. */
export function tenacityPoints(fails: number): number {
  return Math.min(BELT_TENACITY_MAX_FAILS, Math.max(0, fails)) * BELT_TENACITY_STEP
}
