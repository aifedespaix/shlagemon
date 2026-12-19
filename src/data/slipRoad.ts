import type { ItemId } from '~/data/items'
import type { LootTierId } from '~/type/lootbox'
import { chromaticPotion, psyEgg, shlagPurePotion } from '~/data/items'

/**
 * Slip Road, le marché noir du cybercafé de Clito Land (voir `docs/slip-road.md`).
 * On y paie en Shlagémons, jamais en argent. Les textes sont dans
 * `src/data/slipRoad.i18n.yml`, rangés sous `data.slipRoad.<id>`.
 */

/** Ce que demande un vendeur en échange. */
export type PriceRuleId = 'any' | 'lvl20' | 'lvl70' | 'rar30' | 'rar40' | 'rar100' | 'shiny' | 'three50' | 'strongest'

export type SlipCategory = 'fioles' | 'specimens' | 'divers' | 'unique'

export type SlipReward
  = | { kind: 'item', id: ItemId, qty: number }
    | { kind: 'wem' }
    | { kind: 'box', tier: LootTierId }
    | { kind: 'shlagpur', amount: number }

export interface SlipListing {
  readonly id: string
  readonly category: SlipCategory
  /** Icône UnoCSS. */
  readonly icon: string
  readonly rule: PriceRuleId
  readonly reward: SlipReward
  /** Exemplaires disponibles chaque jour (une seule fois pour un `unique`). */
  readonly stock: number
  /** Annonce à exemplaire unique : jamais réapprovisionnée. */
  readonly unique?: boolean
  /** Note du vendeur, sur 5. */
  readonly rating: number
  /** Ventes affichées du vendeur. */
  readonly sales: number
  /** Nombre d'avis `review1…reviewN` écrits dans le fichier de textes. */
  readonly reviews: number
  /** Arnaque : l'effet de l'objet n'est pas celui de l'annonce. */
  readonly trap?: 'cruelle' | 'legere'
}

export const slipListings: readonly SlipListing[] = [
  {
    id: 'chroma',
    category: 'fioles',
    icon: 'i-mdi:flask-round-bottom',
    rule: 'shiny',
    reward: { kind: 'item', id: chromaticPotion.id, qty: 3 },
    stock: 2,
    rating: 4.8,
    sales: 212,
    reviews: 3,
  },
  {
    id: 'pure',
    category: 'fioles',
    icon: 'i-mdi:flask',
    rule: 'rar100',
    reward: { kind: 'item', id: shlagPurePotion.id, qty: 20 },
    stock: 1,
    rating: 4.9,
    sales: 540,
    reviews: 2,
  },
  {
    id: 'wem',
    category: 'specimens',
    icon: 'i-mdi:egg-easter',
    rule: 'strongest',
    reward: { kind: 'wem' },
    stock: 1,
    unique: true,
    rating: 5,
    sales: 9,
    reviews: 2,
  },
  {
    id: 'psy',
    category: 'specimens',
    icon: 'i-mdi:egg',
    rule: 'lvl70',
    reward: { kind: 'item', id: psyEgg.id, qty: 3 },
    stock: 3,
    rating: 4.2,
    sales: 61,
    reviews: 1,
  },
  {
    id: 'box',
    category: 'divers',
    icon: 'i-mdi:package-variant-closed',
    rule: 'three50',
    reward: { kind: 'box', tier: 'legendary' },
    stock: 1,
    rating: 4.6,
    sales: 33,
    reviews: 1,
  },
  {
    id: 'bag',
    category: 'divers',
    icon: 'i-mdi:sack',
    rule: 'rar30',
    reward: { kind: 'shlagpur', amount: 5000 },
    stock: 4,
    rating: 4.4,
    sales: 128,
    reviews: 1,
  },
  {
    id: 'berserk',
    category: 'unique',
    icon: 'i-mdi:needle',
    rule: 'rar40',
    reward: { kind: 'item', id: 'slip-berserk', qty: 1 },
    stock: 5,
    rating: 4.9,
    sales: 3,
    reviews: 3,
    trap: 'cruelle',
  },
  {
    id: 'shield',
    category: 'unique',
    icon: 'i-mdi:shield-star',
    rule: 'rar40',
    reward: { kind: 'item', id: 'slip-shield', qty: 1 },
    stock: 5,
    rating: 4.9,
    sales: 3,
    reviews: 2,
    trap: 'cruelle',
  },
  {
    id: 'prodige',
    category: 'unique',
    icon: 'i-mdi:pill',
    rule: 'lvl20',
    reward: { kind: 'item', id: 'slip-prodige', qty: 1 },
    stock: 3,
    rating: 4.7,
    sales: 7,
    reviews: 2,
    trap: 'cruelle',
  },
  {
    id: 'stone',
    category: 'unique',
    icon: 'i-mdi:diamond-stone',
    rule: 'any',
    reward: { kind: 'item', id: 'slip-stone', qty: 1 },
    stock: 5,
    rating: 4.5,
    sales: 15,
    reviews: 1,
    trap: 'cruelle',
  },
  {
    id: 'cert',
    category: 'unique',
    icon: 'i-mdi:certificate',
    rule: 'rar30',
    reward: { kind: 'item', id: 'slip-cert', qty: 1 },
    stock: 2,
    rating: 4.3,
    sales: 22,
    reviews: 1,
    trap: 'cruelle',
  },
  {
    id: 'rest',
    category: 'unique',
    icon: 'i-mdi:sleep-off',
    rule: 'any',
    reward: { kind: 'item', id: 'slip-rest', qty: 1 },
    stock: 6,
    rating: 4.6,
    sales: 44,
    reviews: 1,
    trap: 'legere',
  },
  {
    id: 'xp',
    category: 'unique',
    icon: 'i-mdi:school',
    rule: 'lvl20',
    reward: { kind: 'item', id: 'slip-xp', qty: 1 },
    stock: 3,
    rating: 4.8,
    sales: 19,
    reviews: 1,
    trap: 'legere',
  },
]

export function slipListing(id: string): SlipListing | undefined {
  return slipListings.find(l => l.id === id)
}

/** Nombre de Shlagémons demandés par une règle. */
export const priceCount: Record<PriceRuleId, number> = {
  any: 1,
  lvl20: 1,
  lvl70: 1,
  rar30: 1,
  rar40: 1,
  rar100: 1,
  shiny: 1,
  three50: 3,
  strongest: 1,
}

/** Catégories affichées dans la colonne de gauche, dans l'ordre. */
export const slipCategories: readonly ('all' | SlipCategory)[] = [
  'all',
  'fioles',
  'specimens',
  'divers',
  'unique',
]
