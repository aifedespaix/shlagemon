import { ANOMALY_MAX_LEVEL, ANOMALY_MAX_RARITY, BASE_MAX_LEVEL, BASE_MAX_RARITY } from '~/constants/progression'

/** Palier de Défi : 1 à 3, puis 4 = Anomalie. */
export type ChallengeTier = 1 | 2 | 3 | 4

/** Niveau et rareté de tous les adversaires d'un palier de Défi. */
export interface ChallengeProfile {
  level: number
  rarity: number
  /** Les adversaires ont des potions (voir utils/enemyKit). */
  kit: boolean
}

/**
 * Les Défis montent du niveau de l'arène jusqu'au maximum du jeu : le palier 3
 * est le même dans les quatre arènes (100 / rareté 100), l'Anomalie aussi (200 / 200).
 * À ce stade, seul le choix des types départage les deux équipes.
 */
export function challengeProfile(arenaLevel: number, tier: ChallengeTier): ChallengeProfile {
  if (tier === 4)
    return { level: ANOMALY_MAX_LEVEL, rarity: ANOMALY_MAX_RARITY, kit: true }
  return {
    level: Math.round(arenaLevel + (BASE_MAX_LEVEL - arenaLevel) * tier / 3),
    rarity: [50, 75, BASE_MAX_RARITY][tier - 1],
    kit: tier > 1,
  }
}

/**
 * Paliers proposés. Une fois l'anomalie ouverte, le palier Anomalie (200/200)
 * prend la place du troisième : le Défi le plus dur n'est plus à 100.
 */
export function challengeTiers(anomaly: boolean): readonly ChallengeTier[] {
  return anomaly
    ? [1, 2, 4]
    : [1, 2, 3]
}
