import type { LootTierId } from '~/type/lootbox'
import type { DexShlagemon } from '~/type/shlagemon'
import type { TypeName } from '~/type/shlagemonType'
import { hasShiny } from '~/utils/shiny'

export type ExpeditionMissionId = 'recon' | 'marsh' | 'forge' | 'altitude' | 'cryo' | 'psychic' | 'shiny' | 'legendary' | 'patrol' | 'foyer' | 'noyau'

export type ExpeditionDifficulty = 1 | 2 | 3 | 4

/** Condition à remplir par un Shlagémon pour occuper un poste. */
export interface ExpeditionPost {
  /** Au moins un de ces types. */
  readonly types?: readonly TypeName[]
  readonly minLevel: number
  readonly minRarity?: number
  readonly shiny?: boolean
  readonly legendary?: boolean
}

export interface ExpeditionMission {
  readonly id: ExpeditionMissionId
  readonly durationMs: number
  readonly posts: readonly ExpeditionPost[]
  readonly shlagpur: number
  readonly box: LootTierId
  /** Difficulté à réunir l'équipe, de 1 (facile) à 4 (extrême). */
  readonly difficulty: ExpeditionDifficulty
  /** Toujours proposée, jamais retirée de la rotation. */
  readonly fixed?: boolean
  /** Proposée seulement pendant l'anomalie (toujours présente, hors rotation). */
  readonly anomalyOnly?: boolean
}

const MINUTE = 60_000

export const expeditionMissions: Record<ExpeditionMissionId, ExpeditionMission> = {
  recon: {
    id: 'recon',
    durationMs: 10 * MINUTE,
    posts: [
      { minLevel: 1 },
    ],
    shlagpur: 60,
    box: 'normal',
    difficulty: 1,
    fixed: true,
  },
  marsh: {
    id: 'marsh',
    durationMs: 30 * MINUTE,
    posts: [
      {
        types: ['poison', 'plante'],
        minLevel: 30,
      },
    ],
    shlagpur: 150,
    box: 'normal',
    difficulty: 1,
  },
  forge: {
    id: 'forge',
    durationMs: 45 * MINUTE,
    posts: [
      {
        types: ['feu', 'roche'],
        minLevel: 50,
      },
    ],
    shlagpur: 250,
    box: 'rare',
    difficulty: 2,
  },
  altitude: {
    id: 'altitude',
    durationMs: 45 * MINUTE,
    posts: [
      {
        types: ['vol', 'electrique'],
        minLevel: 40,
        minRarity: 20,
      },
    ],
    shlagpur: 250,
    box: 'rare',
    difficulty: 2,
  },
  cryo: {
    id: 'cryo',
    durationMs: 90 * MINUTE,
    posts: [
      {
        types: ['glace', 'eau'],
        minLevel: 60,
      },
      { minLevel: 60 },
    ],
    shlagpur: 480,
    box: 'rare',
    difficulty: 2,
  },
  psychic: {
    id: 'psychic',
    durationMs: 120 * MINUTE,
    posts: [
      {
        types: ['psy'],
        minLevel: 80,
        minRarity: 40,
      },
    ],
    shlagpur: 700,
    box: 'epic',
    difficulty: 3,
  },
  shiny: {
    id: 'shiny',
    durationMs: 180 * MINUTE,
    posts: [
      { shiny: true, minLevel: 80 },
      {
        types: ['spectre', 'metal'],
        minLevel: 80,
      },
    ],
    shlagpur: 1200,
    box: 'epic',
    difficulty: 3,
  },
  legendary: {
    id: 'legendary',
    durationMs: 240 * MINUTE,
    posts: [
      { legendary: true, minLevel: 1 },
    ],
    shlagpur: 2000,
    box: 'legendary',
    difficulty: 3,
  },
  patrol: {
    id: 'patrol',
    durationMs: 90 * MINUTE,
    posts: [
      { minLevel: 100, minRarity: 100 },
      { minLevel: 100, minRarity: 100 },
      { minLevel: 100, minRarity: 100 },
    ],
    shlagpur: 900,
    box: 'epic',
    difficulty: 3,
    anomalyOnly: true,
  },
  foyer: {
    id: 'foyer',
    durationMs: 180 * MINUTE,
    posts: [
      { minLevel: 150, minRarity: 150 },
      { minLevel: 150, minRarity: 150 },
      { minLevel: 150, minRarity: 150, shiny: true },
    ],
    shlagpur: 2200,
    box: 'legendary',
    difficulty: 4,
    anomalyOnly: true,
  },
  noyau: {
    id: 'noyau',
    durationMs: 300 * MINUTE,
    posts: [
      { minLevel: 190, minRarity: 190 },
      { minLevel: 190, minRarity: 190 },
      { minLevel: 190, minRarity: 190 },
    ],
    shlagpur: 4500,
    box: 'legendary',
    difficulty: 4,
    anomalyOnly: true,
  },
}

export const expeditionMissionIds = Object.keys(expeditionMissions) as ExpeditionMissionId[]

/** Emplacements de base. */
export const BASE_EXPEDITION_SLOTS = 2
/** Plafond d'emplacements. */
export const MAX_EXPEDITION_SLOTS = 8
/** Durée d'une rotation des missions proposées. */
export const OFFER_ROTATION_MS = 4 * 60 * MINUTE
/** Nombre de missions tournantes proposées (en plus de la mission fixe). */
const ROTATING_OFFERS = 4

/** Gain de base : 8 + durée en minutes × 0,2, de +10 (10 min) à +50 (plafond, dès ~3 h). */
function baseProgressGain(durationMs: number): number {
  return Math.min(50, Math.max(10, Math.round(8 + durationMs / MINUTE * 0.2)))
}

/** Rareté garantie par Shlagémon envoyé : +10 à +50 selon la durée, ×1,5 en anomalie. */
export function expeditionRarityGain(mission: Pick<ExpeditionMission, 'durationMs' | 'anomalyOnly'>): number {
  const base = baseProgressGain(mission.durationMs)
  return mission.anomalyOnly
    ? Math.round(base * 1.5)
    : base
}

/** Niveaux garantis par Shlagémon envoyé : le même nombre que la rareté. */
export function expeditionLevelGain(mission: Pick<ExpeditionMission, 'durationMs' | 'anomalyOnly'>): number {
  return expeditionRarityGain(mission)
}

/** Rareté réellement gagnée par un Shlagémon : rognée au plafond, nulle si la rareté suit son niveau. */
export function monRarityGain(mission: Pick<ExpeditionMission, 'durationMs' | 'anomalyOnly'>, mon: Pick<DexShlagemon, 'rarity' | 'rarityFollowsLevel'>, maxRarity: number): number {
  if (mon.rarityFollowsLevel)
    return 0
  return Math.max(0, Math.min(expeditionRarityGain(mission), maxRarity - mon.rarity))
}

/** Mode d'une sortie : progression (rareté, niveaux, chance d'ultra) ou ressources (gros gains, rareté 200 requise). */
export type ExpeditionMode = 'progress' | 'resources'

/** Rareté que chaque Shlagémon doit avoir pour une sortie « ressources ». */
export const RESOURCE_MIN_RARITY = 200
/** Multiplicateur de ShlagPur d'une sortie « ressources » (en plus d'une seconde boîte). */
export const RESOURCE_MULTIPLIER = 3

/** Le Shlagémon a-t-il la rareté pour une sortie « ressources » ? */
export function canDoResources(mon: Pick<DexShlagemon, 'rarity'>): boolean {
  return mon.rarity >= RESOURCE_MIN_RARITY
}

/** Temps retiré à toutes les expéditions en cours à chaque vague repoussée. */
export const WAVE_EXPEDITION_BOOST_MS = 2 * MINUTE

/** Emplacements d'expédition : 2 + 1 par Shlagémon légendaire possédé. */
export function expeditionSlots(legendaryCount: number): number {
  return Math.min(MAX_EXPEDITION_SLOTS, BASE_EXPEDITION_SLOTS + Math.max(0, legendaryCount))
}

/** Raison pour laquelle un Shlagémon ne peut pas occuper ce poste, ou `null` s'il convient. */
export type PostMismatch = 'legendary' | 'shiny' | 'type' | 'level' | 'rarity'

export function postMismatch(post: ExpeditionPost, mon: Pick<DexShlagemon, 'lvl' | 'rarity' | 'isShiny' | 'isUltra' | 'ultraUnlocked' | 'base'>): PostMismatch | null {
  if (post.legendary && mon.base.speciality !== 'legendary')
    return 'legendary'
  if (post.shiny && !hasShiny(mon))
    return 'shiny'
  if (post.types && !mon.base.types.some(t => post.types!.includes(t.id as TypeName)))
    return 'type'
  if (mon.lvl < post.minLevel)
    return 'level'
  if (post.minRarity && mon.rarity < post.minRarity)
    return 'rarity'
  return null
}

function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

/** Missions proposées à cet instant : la fixe + 4 tournantes (mêmes pour toute la rotation). */
export function expeditionOffers(at: number, anomaly = false): ExpeditionMissionId[] {
  const bucket = Math.floor(at / OFFER_ROTATION_MS)
  const rnd = seeded(bucket * 2654435761)
  const rotating = expeditionMissionIds.filter(id => !expeditionMissions[id].fixed && !expeditionMissions[id].anomalyOnly)
  for (let i = rotating.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [rotating[i], rotating[j]] = [rotating[j], rotating[i]]
  }
  const fixed = expeditionMissionIds.filter(id => expeditionMissions[id].fixed)
  const picked = rotating.slice(0, ROTATING_OFFERS)
  return [
    ...fixed,
    ...expeditionMissionIds.filter(id => picked.includes(id)),
    ...(anomaly
      ? expeditionMissionIds.filter(id => expeditionMissions[id].anomalyOnly)
      : []),
  ]
}

/** Temps restant avant la prochaine rotation. */
export function nextOfferRotationMs(at: number): number {
  return OFFER_ROTATION_MS - (at % OFFER_ROTATION_MS)
}

/** Butin en Shlagpur : ×1,5 si un Shlagémon envoyé est du type de la semaine. */
export function expeditionShlagpur(mission: ExpeditionMission, weeklyMatch: boolean): number {
  return Math.round(mission.shlagpur * (weeklyMatch ? 1.5 : 1))
}

/** Ce qu'un Shlagémon gagnerait en revenant d'une sortie « progression ». */
export interface MonProgress {
  rarity: number
  levels: number
}

/** Rareté et niveaux réellement gagnés, rognés aux plafonds (niveaux nuls si l'XP est bloquée). */
export function monProgress(
  mission: Pick<ExpeditionMission, 'durationMs' | 'anomalyOnly'>,
  mon: Pick<DexShlagemon, 'lvl' | 'rarity' | 'rarityFollowsLevel' | 'xpLocked'>,
  caps: { maxRarity: number, maxLevel: number },
): MonProgress {
  return {
    rarity: monRarityGain(mission, mon, caps.maxRarity),
    levels: mon.xpLocked
      ? 0
      : Math.max(0, Math.min(expeditionLevelGain(mission), caps.maxLevel - mon.lvl)),
  }
}

type SquadCandidate = Pick<DexShlagemon, 'id' | 'lvl' | 'rarity' | 'isShiny' | 'isUltra' | 'ultraUnlocked' | 'base'>

/**
 * Compose la meilleure équipe possible : d'abord le plus de postes pourvus, puis
 * le plus de Shlagémons qui progressent, puis le plus gros gain, puis les moins
 * avancés. Les Shlagémons au maximum complètent les postes restants.
 *
 * @param posts Postes de la mission (3 au plus, la recherche est exhaustive).
 * @param mons Shlagémons utilisables.
 * @param gainOf Gain d'un Shlagémon (0 = au maximum, ou sortie « ressources »).
 */
export function planSquad<T extends SquadCandidate>(
  posts: readonly ExpeditionPost[],
  mons: readonly T[],
  gainOf: (mon: T) => number = () => 0,
): (string | null)[] {
  const gains = new Map(mons.map(m => [
    m.id,
    gainOf(m),
  ]))
  const sorted = [...mons].sort((a, b) => gains.get(b.id)! - gains.get(a.id)! || a.lvl - b.lvl)
  // Avec n postes, les n meilleurs « qui progressent » et les n meilleurs « au max » suffisent.
  const candidates = posts.map((post) => {
    const fit = sorted.filter(m => postMismatch(post, m) === null)
    return [
      ...fit.filter(m => gains.get(m.id)! > 0).slice(0, posts.length),
      ...fit.filter(m => gains.get(m.id)! <= 0).slice(0, posts.length),
    ]
  })

  let best: (string | null)[] = posts.map(() => null)
  let bestScore = [0, 0, 0, 0]
  const squad: (T | null)[] = []
  const used = new Set<string>()

  function visit(i: number) {
    if (i === posts.length) {
      const chosen = squad.filter((m): m is T => !!m)
      const score = [
        chosen.length,
        chosen.filter(m => gains.get(m.id)! > 0).length,
        chosen.reduce((sum, m) => sum + gains.get(m.id)!, 0),
        -chosen.reduce((sum, m) => sum + m.lvl, 0),
      ]
      const diff = score.findIndex((v, j) => v !== bestScore[j])
      if (diff !== -1 && score[diff] > bestScore[diff]) {
        bestScore = score
        best = squad.map(m => m?.id ?? null)
      }
      return
    }
    for (const mon of candidates[i]) {
      if (used.has(mon.id))
        continue
      used.add(mon.id)
      squad[i] = mon
      visit(i + 1)
      used.delete(mon.id)
    }
    squad[i] = null
    visit(i + 1)
  }

  visit(0)
  return best
}

/** Tri de la liste des missions prêtes. */
export type ExpeditionSort = 'gain' | 'rate' | 'easy' | 'fast'

/**
 * Range les missions selon le critère choisi ; `gainOf` dépend du mode (rareté
 * et niveaux, ou ShlagPur). À égalité, le plus de ShlagPur d'abord.
 */
export function sortExpeditions(
  ids: readonly ExpeditionMissionId[],
  sort: ExpeditionSort,
  gainOf: (mission: ExpeditionMission) => number,
): ExpeditionMissionId[] {
  const compare: Record<ExpeditionSort, (a: ExpeditionMission, b: ExpeditionMission) => number> = {
    gain: (a, b) => gainOf(b) - gainOf(a),
    rate: (a, b) => gainOf(b) / b.durationMs - gainOf(a) / a.durationMs,
    easy: (a, b) => a.difficulty - b.difficulty || a.durationMs - b.durationMs,
    fast: (a, b) => a.durationMs - b.durationMs,
  }
  return [...ids].sort((a, b) =>
    compare[sort](expeditionMissions[a], expeditionMissions[b])
    || expeditionMissions[b].shlagpur - expeditionMissions[a].shlagpur)
}
