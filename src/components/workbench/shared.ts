import type { Item } from '~/type/item'
import { allItems } from '~/data/items'

/** Ce qu'affiche un tube ou la fiole de sortie. */
export interface Vial {
  icon: string
  iconClass?: string
}

export interface Side {
  name: string
  /** Stock actuel, puis ce qu'il en restera. */
  count?: string
  next?: string
}

export const byId: Record<string, Item> = Object.fromEntries((allItems as readonly Item[]).map(i => [i.id, i]))

export const STATS = [
  'attack',
  'defense',
  'vitality',
  'xp',
  'capture',
] as const
export const TIERS = ['', 'super-', 'hyper-'] as const
export const TIER_KEYS = ['normal', 'super', 'hyper'] as const

export const potionId = (tier: number, stat: string) => `${TIERS[tier]}${stat}-potion`
