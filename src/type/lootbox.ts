import type { ItemId } from '~/data/items'

/** Niveaux de boîte, du moins au plus généreux. */
export type LootTierId = 'normal' | 'rare' | 'epic' | 'legendary'

/** Rareté d'un cadeau : 0 normal, 1 rare, 2 épique, 3 légendaire. */
export type LootRarity = 0 | 1 | 2 | 3

/** `chips` : jetons du casino ; `etron` : parts d'Étron Coin de la bourse. */
export type LootCurrency = 'shlagidolar' | 'shlagidiamond' | 'shlagpur' | 'chips' | 'etron'

/** D'où vient une boîte. Une nouvelle fonctionnalité ajoute sa valeur ici. */
export type LootSource = 'arena' | 'arena-challenge' | 'king' | 'bar' | 'login' | 'achievement' | 'event' | 'laboratory' | 'village' | 'casino' | 'slip-road' | 'quest' | 'nightclub' | 'debug'

/** Description d'un niveau de boîte. */
export interface LootTier {
  readonly id: LootTierId
  /** Nombre de cadeaux tirés à l'ouverture. */
  readonly gifts: number
  /** Poids de tirage par rareté (normal, rare, épique, légendaire). */
  readonly weights: readonly [number, number, number, number]
  /** Pas de pitié (épique/légendaire garanti) sur ce niveau. */
  readonly noPity?: boolean
  /** Rareté minimale garantie pour le meilleur cadeau de la boîte. */
  readonly minBest: LootRarity
  /** Multiplicateur de quantité des cadeaux courants (raretés 0-1 et monnaies). */
  readonly qtyMul: number
}

/**
 * Une ligne d'un contenu possible, déjà résolue pour le joueur.
 * `ids` : un seul est tiré au hasard. `weight` : poids dans sa rareté (1 par défaut).
 */
export type LootEntry
  = | { readonly kind: 'item', readonly ids: readonly ItemId[], readonly qty: readonly [number, number], readonly weight?: number }
    | { readonly kind: 'currency', readonly currency: LootCurrency, readonly qty: readonly [number, number], readonly weight?: number }
    | { readonly kind: 'cosmetic', readonly ids: readonly string[], readonly weight?: number }

/**
 * Ce que le jeu sait du joueur au moment d'ouvrir une boîte : ses paliers
 * d'objets, son économie, ses objets uniques. Les contenus en sont déduits.
 */
export interface LootContext {
  /** Palier connu par famille d'objets (-1 : aucun). Voir `lootFloor.ts`. */
  readonly floors: Readonly<Record<string, number>>
  /** Gain moyen d'une victoire dans la zone sauvage la plus haute accessible. */
  readonly dollarsPerWin: number
  /** Récompense du dernier roi vaincu, en Shlagédiamonds. */
  readonly diamondsPerKing: number
  /** Shlagpurs gagnés par minute au laboratoire ; 0 tant qu'il est verrouillé. */
  readonly shlagpurPerMinute: number
  /** Objets uniques déjà possédés ou portés : jamais redonnés. */
  readonly owned: ReadonlySet<string>
  /** Objets sortis au moins une fois de l'Établi : eux seuls peuvent retomber en boîte. */
  readonly crafted?: ReadonlySet<string>
  /** Anomalie ouverte : Master Shlagéballs et potions de soin fortes deviennent courantes. */
  readonly anomaly?: boolean
  /** Niveau max de la zone sauvage la plus haute accessible : ouvre les objets rares. */
  readonly level?: number
  /** Casino ouvert : les boîtes peuvent donner des jetons. */
  readonly casino?: boolean
  /** Parts d'Étron Coin que vaut une victoire ; 0 tant que la bourse est fermée. */
  readonly etronPerWin?: number
  /** Objets d'évolution dont un Shlagémon du joueur a encore besoin. */
  readonly evolutions?: ReadonlySet<string>
  /** Cosmétiques déjà gagnés : jamais redonnés. */
  readonly cosmetics?: ReadonlySet<string>
}

/** Un cadeau tiré. */
export type LootGift
  = | { readonly kind: 'item', readonly id: ItemId, readonly qty: number, readonly rarity: LootRarity }
    | { readonly kind: 'currency', readonly currency: LootCurrency, readonly qty: number, readonly rarity: LootRarity }
    | { readonly kind: 'cosmetic', readonly id: string, readonly qty: 1, readonly rarity: LootRarity }

/** Compteurs de pitié : ouvertures consécutives sans épique / sans légendaire. */
export interface LootPity {
  epic: number
  legendary: number
}

/** Une boîte en attente d'ouverture. */
export interface LootBoxEntry {
  /** Coffre de fête : ses cadeaux en plus, voir `data/festivals`. */
  readonly festival?: string
  readonly id: string
  readonly tier: LootTierId
  readonly source: LootSource
  /** Clé d'unicité de la récompense (ex. `arena40:first`), si elle en a une. */
  readonly key?: string
  readonly at: number
}

/** Résultat de l'ouverture d'une boîte. */
export interface LootOpening {
  readonly tier: LootTierId
  readonly gifts: LootGift[]
}
