import type { LootTierId } from '~/type/lootbox'
import { featureSeries } from '~/utils/featureAchievements'

/**
 * Rangement et récompense des succès, déduits de l'identifiant (aucune donnée à
 * dupliquer dans le store). La difficulté (1 à 4) donne le palier de médaille
 * et la récompense en loot boxes : à régler dans `rewardByDifficulty`.
 */
export type AchievementCategory
  = | 'combat' | 'capture' | 'collection' | 'progress' | 'economy' | 'zone' | 'king' | 'village' | 'pc' | 'misc'

export type AchievementDifficulty = 1 | 2 | 3 | 4

export interface AchievementMeta {
  category: AchievementCategory
  difficulty: AchievementDifficulty
}

export interface AchievementReward {
  tier: LootTierId
  count: number
}

export const achievementCategories: AchievementCategory[] = [
  'combat',
  'capture',
  'collection',
  'progress',
  'economy',
  'zone',
  'king',
  'village',
  'pc',
  'misc',
]

/** Palier 1 (Bronze) sans boîte ; 2 Argent, 3 Or, 4 Platine. */
export const rewardByDifficulty: Record<AchievementDifficulty, AchievementReward | null> = {
  1: null,
  2: { tier: 'normal', count: 1 },
  3: { tier: 'rare', count: 2 },
  4: { tier: 'epic', count: 3 },
}

/** Succès au sommet du jeu : trois boîtes légendaires. */
export const summitAchievements: readonly string[] = [
  'dex-full-100',
  'dex-ultra-all',
  'dex-rarity200-all',
  'boss-final',
  'series-all',
]

/** Séries réservées à l'anomalie (invisibles tant qu'elle n'a pas frappé). */
const anomalySeries: readonly string[] = [
  'ultra',
  'rarity200',
  'lvl200',
  'fach',
  'ambush',
  'resistance',
  'pur',
  'arenaano',
  'arenastreak',
]
const anomalySummits: readonly string[] = [
  'dex-ultra-all',
  'dex-rarity200-all',
  'boss-final',
  'ultra-master',
]

/**
 * Succès cachés tant que l'anomalie n'est pas déclenchée : ultra shiny,
 * rareté 200, niveau 200, boss final.
 */
export function isAnomalyAchievement(id: string): boolean {
  if (anomalySummits.includes(id))
    return true
  if (/^zone-.+-(?:ultra|rarity-200)$/.test(id))
    return true
  const prefix = id.replace(/-\d+$/, '')
  return prefix !== id && anomalySeries.includes(prefix)
}

interface Series { category: AchievementCategory, thresholds: number[], difficulties: AchievementDifficulty[] }

const series: Record<string, Series> = {
  'money': {
    category: 'economy',
    thresholds: [100, 1000, 10000, 100000, 1000000],
    difficulties: [1, 2, 2, 3, 4],
  },
  'item': {
    category: 'economy',
    thresholds: [1, 10, 100, 1000, 10000],
    difficulties: [1, 1, 2, 3, 3],
  },
  'capture': {
    category: 'capture',
    thresholds: [1, 10, 100, 1000],
    difficulties: [1, 2, 3, 4],
  },
  'avg': {
    category: 'progress',
    thresholds: [
      10,
      20,
      30,
      40,
      50,
      60,
      70,
      80,
      90,
      100,
    ],
    difficulties: [1, 1, 2, 2, 2, 3, 3, 3, 4, 4],
  },
  'lvl100': {
    category: 'progress',
    thresholds: [1, 10, 100],
    difficulties: [3, 3, 4],
  },
  'win': {
    category: 'combat',
    thresholds: [1, 10, 100, 1000, 10000],
    difficulties: [1, 2, 2, 3, 4],
  },
  'stronger': {
    category: 'combat',
    thresholds: [1, 10, 100, 1000, 10000],
    difficulties: [1, 2, 3, 3, 4],
  },
  'loss': {
    category: 'combat',
    thresholds: [1, 10, 100, 1000],
    difficulties: [1, 1, 2, 2],
  },
  'shiny': {
    category: 'collection',
    thresholds: [1, 10, 100, 1000],
    difficulties: [2, 2, 3, 4],
  },
  'rarity100': {
    category: 'collection',
    thresholds: [1, 10, 50, 100],
    difficulties: [2, 2, 3, 3],
  },
  'ultra': {
    category: 'collection',
    thresholds: [1, 10, 50, 100],
    difficulties: [3, 3, 4, 4],
  },
  'rarity200': {
    category: 'collection',
    thresholds: [1, 10, 50, 100],
    difficulties: [3, 3, 4, 4],
  },
  'lvl200': {
    category: 'progress',
    thresholds: [1, 10, 100],
    difficulties: [3, 4, 4],
  },
  'fach': {
    category: 'combat',
    thresholds: [10, 50, 200, 1000],
    difficulties: [2, 3, 3, 4],
  },
  'ambush': {
    category: 'combat',
    thresholds: [1, 10, 50],
    difficulties: [3, 3, 4],
  },
  'resistance': {
    category: 'progress',
    thresholds: [5, 10, 17],
    difficulties: [3, 3, 4],
  },
  'pur': {
    category: 'economy',
    thresholds: [1000, 10000, 100000],
    difficulties: [2, 3, 4],
  },
  'arenaano': {
    category: 'combat',
    thresholds: [1, 10, 50],
    difficulties: [3, 3, 4],
  },
  'arenastreak': {
    category: 'combat',
    thresholds: [3, 7],
    difficulties: [3, 4],
  },
  'login': {
    category: 'misc',
    thresholds: [7, 30],
    difficulties: [2, 3],
  },
  'dex': {
    category: 'collection',
    thresholds: [10, 50, 75, 99, 100],
    difficulties: [2, 2, 3, 3, 4],
  },
  'minigame': {
    category: 'village',
    thresholds: [1, 5, 10],
    difficulties: [1, 2, 3],
  },
  'bar-round': {
    category: 'village',
    thresholds: [1, 10, 50],
    difficulties: [1, 2, 3],
  },
  'king': {
    category: 'king',
    thresholds: [1, 2, 3, 4, 5, 6, 7, 10, 15],
    difficulties: [2, 2, 3, 3, 3, 4, 4, 4, 4],
  },
  ...Object.fromEntries(featureSeries.map(s => [s.key, s])),
}

const zoneWinDifficulty: Record<number, AchievementDifficulty> = { 10: 1, 100: 1, 1000: 2 }

/** Catégorie et difficulté d'un succès ; `null` si l'identifiant est inconnu. */
export function achievementMeta(id: string): AchievementMeta | null {
  // Une série de quêtes finie : trois boîtes épiques.
  if (id.startsWith('series-'))
    return { category: 'progress', difficulty: 4 }
  if (id === 'team-6')
    return { category: 'progress', difficulty: 1 }
  if (id === 'bar-all-gossips')
    return { category: 'village', difficulty: 2 }
  if (id === 'dex-full-100')
    return { category: 'collection', difficulty: 4 }

  if (id === 'dex-ultra-all' || id === 'dex-rarity200-all')
    return { category: 'collection', difficulty: 4 }
  if (id === 'ultra-master')
    return { category: 'capture', difficulty: 4 }
  if (id === 'boss-final')
    return { category: 'progress', difficulty: 4 }

  const zone = id.match(/^zone-.+-(complete|shiny|rarity-100|ultra|rarity-200|win-(\d+))$/)
  if (zone) {
    if (zone[2])
      return { category: 'zone', difficulty: zoneWinDifficulty[Number(zone[2])] ?? 1 }
    return {
      category: 'zone',
      difficulty: zone[1] === 'complete'
        ? 2
        : 3,
    }
  }

  const m = id.match(/^(.*)-(\d+)$/)
  const s = m && series[m[1]]
  if (!m || !s)
    return null
  const i = s.thresholds.indexOf(Number(m[2]))
  if (i < 0)
    return null
  return { category: s.category, difficulty: s.difficulties[i] ?? 1 }
}

/** Récompense en boîtes d'un succès (`null` = aucune, juste la médaille). */
export function achievementReward(id: string): AchievementReward | null {
  if (summitAchievements.includes(id))
    return { tier: 'legendary', count: 3 }
  const meta = achievementMeta(id)
  if (!meta)
    return null
  return rewardByDifficulty[meta.difficulty]
}
