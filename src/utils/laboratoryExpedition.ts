import type { LootTierId } from '~/type/lootbox'

export type ExpeditionTierId = 'short' | 'medium' | 'long'

export interface ExpeditionTier {
  readonly id: ExpeditionTierId
  readonly durationMs: number
  /** Niveau minimum du Shlagémon envoyé. */
  readonly minLevel: number
  readonly shlagpur: number
  readonly box: LootTierId
}

const MINUTE = 60_000

export const expeditionTiers: Record<ExpeditionTierId, ExpeditionTier> = {
  short: {
    id: 'short',
    durationMs: 10 * MINUTE,
    minLevel: 1,
    shlagpur: 60,
    box: 'normal',
  },
  medium: {
    id: 'medium',
    durationMs: 45 * MINUTE,
    minLevel: 50,
    shlagpur: 250,
    box: 'rare',
  },
  long: {
    id: 'long',
    durationMs: 180 * MINUTE,
    minLevel: 100,
    shlagpur: 900,
    box: 'epic',
  },
}

export const expeditionTierIds = Object.keys(expeditionTiers) as ExpeditionTierId[]

/** Expéditions en parallèle. */
export const EXPEDITION_SLOTS = 2

/** Temps retiré à toutes les expéditions en cours à chaque vague repoussée. */
export const WAVE_EXPEDITION_BOOST_MS = 2 * MINUTE

export function canSend(tier: ExpeditionTier, level: number): boolean {
  return level >= tier.minLevel
}

/** Butin en Shlagpur : ×1,5 si le Shlagémon envoyé est du type de la semaine. */
export function expeditionShlagpur(tier: ExpeditionTier, weeklyMatch: boolean): number {
  return Math.round(tier.shlagpur * (weeklyMatch ? 1.5 : 1))
}
