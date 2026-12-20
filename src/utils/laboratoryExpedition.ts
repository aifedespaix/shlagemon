import type { LootTierId } from '~/type/lootbox'
import type { DexShlagemon } from '~/type/shlagemon'
import type { TypeName } from '~/type/shlagemonType'

export type ExpeditionMissionId = 'recon' | 'marsh' | 'forge' | 'altitude' | 'cryo' | 'psychic' | 'shiny' | 'legendary' | 'patrol' | 'foyer' | 'noyau'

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
  /** Toujours proposée, jamais retirée de la rotation. */
  readonly fixed?: boolean
  /** Proposée seulement pendant l'anomalie (toujours présente, hors rotation). */
  readonly anomalyOnly?: boolean
  /** Ce que la mission apporte aux Shlagémons envoyés. */
  readonly growth?: {
    /** XP donnée à chacun, en fraction du niveau en cours. */
    readonly levels: number
  }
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
  },
  legendary: {
    id: 'legendary',
    durationMs: 240 * MINUTE,
    posts: [
      { legendary: true, minLevel: 1 },
    ],
    shlagpur: 2000,
    box: 'legendary',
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
    anomalyOnly: true,
    growth: { levels: 0.5 },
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
    anomalyOnly: true,
    growth: { levels: 1 },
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
    anomalyOnly: true,
    growth: { levels: 2 },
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

/** Rareté garantie par Shlagémon envoyé : durée en minutes ÷ 6 (mini +3), ×2 en anomalie. */
export function expeditionRarityGain(mission: Pick<ExpeditionMission, 'durationMs' | 'anomalyOnly'>): number {
  const base = Math.max(3, Math.round(mission.durationMs / MINUTE / 6))
  return mission.anomalyOnly
    ? base * 2
    : base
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

/** XP donnée au retour d'une sortie de progression, en fraction du niveau en cours. */
export function progressLevels(mission: Pick<ExpeditionMission, 'durationMs' | 'growth'>): number {
  return mission.growth?.levels ?? Math.round(mission.durationMs / MINUTE / 600 * 1000) / 1000
}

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

export function postMismatch(post: ExpeditionPost, mon: Pick<DexShlagemon, 'lvl' | 'rarity' | 'isShiny' | 'base'>): PostMismatch | null {
  if (post.legendary && mon.base.speciality !== 'legendary')
    return 'legendary'
  if (post.shiny && !mon.isShiny)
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
