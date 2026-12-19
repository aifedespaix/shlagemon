import type { LootTier, LootTierId } from '~/type/lootbox'

/**
 * Niveaux de boîte. Les poids et garanties sont documentés dans
 * docs/lootbox.md (table par niveau) ; test/lootbox-coherence vérifie que la
 * valeur espérée croît d'un niveau à l'autre. À régler ici seulement.
 */
export const lootTiers: Record<LootTierId, LootTier> = {
  normal: {
    id: 'normal',
    gifts: 2,
    weights: [85, 15, 0, 0],
    noPity: true,
    minBest: 0,
    qtyMul: 1,
  },
  rare: {
    id: 'rare',
    gifts: 3,
    weights: [50, 40, 10, 0],
    minBest: 1,
    qtyMul: 1,
  },
  epic: {
    id: 'epic',
    gifts: 4,
    weights: [10, 35, 45, 10],
    minBest: 2,
    qtyMul: 1.5,
  },
  legendary: {
    id: 'legendary',
    gifts: 4,
    weights: [0, 10, 55, 35],
    minBest: 2,
    qtyMul: 2,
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
  /** Défi « Anomalie » : adversaires niveau 200 / rareté 200. */
  4: 'legendary',
}

/** Clé quotidienne d'un palier de Défi : une boîte par jour, par arène et par palier. */
export const arenaChallengeKey = (arenaId: string, tier: number) => `${arenaId}:challenge:${tier}`

/**
 * Boîte d'un village terminé à 100 % (une seule fois par village), selon le
 * niveau max de sa zone sauvage : plus généreuse qu'un roi, car le village
 * demande bien plus de travail.
 */
export function villageCompleteTier(maxLevel: number): LootTierId {
  if (maxLevel <= 30)
    return 'rare'
  if (maxLevel <= 75)
    return 'epic'
  return 'legendary'
}

/**
 * Boîtes données en battant le roi d'une zone sauvage, selon le niveau max de
 * la zone : une seule au début, jusqu'à trois à la fin.
 */
export function kingBoxTiers(maxLevel: number): LootTierId[] {
  if (maxLevel <= 15)
    return ['normal']
  if (maxLevel <= 30)
    return ['normal', 'normal']
  if (maxLevel <= 45)
    return ['rare']
  if (maxLevel <= 60)
    return ['rare', 'rare']
  if (maxLevel <= 75)
    return ['epic']
  if (maxLevel <= 90)
    return ['epic', 'epic']
  return ['epic', 'epic', 'legendary']
}
