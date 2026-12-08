import type { LootTier, LootTierId } from '~/type/lootbox'

/**
 * Niveaux de boîte. Les poids sont ceux de la spec (docs/lootbox.md) :
 * à régler ici seulement, rien d'autre ne les duplique.
 */
export const lootTiers: Record<LootTierId, LootTier> = {
  normal: {
    id: 'normal',
    gifts: 2,
    weights: [80, 18, 2, 0],
  },
  rare: {
    id: 'rare',
    gifts: 3,
    weights: [55, 35, 9, 1],
  },
  epic: {
    id: 'epic',
    gifts: 3,
    weights: [25, 45, 25, 5],
  },
  legendary: {
    id: 'legendary',
    gifts: 4,
    weights: [0, 40, 45, 15],
  },
}

export const lootTierIds = Object.keys(lootTiers) as LootTierId[]

/** Ordre d'affichage / de comparaison des niveaux. */
export function tierRank(id: LootTierId): number {
  return lootTierIds.indexOf(id)
}

/** Ouvertures sans épique (resp. légendaire) avant qu'il soit garanti. */
export const LOOT_PITY = { epic: 10, legendary: 40 } as const

/** Boîte donnée à la première victoire d'une arène. */
export const arenaFirstWinTier: Record<string, LootTierId> = {
  arena20: 'normal',
  arena40: 'rare',
  arena60: 'rare',
  arena80: 'epic',
}

/** Boîte donnée à chaque victoire d'un palier de Défi d'arène (1 à 3). */
export const arenaChallengeTier: Record<number, LootTierId> = {
  1: 'rare',
  2: 'epic',
  3: 'legendary',
}
