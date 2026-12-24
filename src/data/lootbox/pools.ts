import type { ItemId } from '~/data/items'
import type { LootCurrency, LootRarity } from '~/type/lootbox'

/**
 * Catalogue des contenus de boîte. Il ne dit pas QUOI donner au joueur, mais
 * COMMENT le calculer : `utils/lootPools.ts` le résout avec ce que le joueur a
 * débloqué (paliers d'objets, économie, objets uniques).
 *
 * Règle d'or : la rareté d'un cadeau ne choisit jamais « potion / super /
 * hyper ». Le palier d'un objet courant est celui que le joueur connaît déjà ;
 * la rareté joue sur la quantité et sur la présence d'objets rares.
 * Rien qui change l'ordre de progression (badges, niveau de capture,
 * multi-XP) ne doit apparaître ici.
 */

/** Objets courants : une famille à paliers (voir `lootFamilies`), donnée au palier connu. */
export interface ConsumableSlot {
  readonly family: string
  /** Quantité au premier palier ; les paliers suivants en donnent moins. */
  readonly qty: readonly [number, number]
  /** Famille toujours disponible, même avant d'en avoir vu une en boutique. */
  readonly always?: boolean
}

export const consumableSlots: readonly ConsumableSlot[] = [
  {
    family: 'heal',
    qty: [2, 4],
    always: true,
  },
  {
    family: 'ball',
    qty: [4, 8],
    always: true,
  },
  {
    family: 'defense',
    qty: [1, 2],
  },
  {
    family: 'attack',
    qty: [1, 2],
  },
  {
    family: 'vitality',
    qty: [1, 2],
  },
  {
    family: 'xp',
    qty: [1, 2],
  },
  {
    family: 'capture',
    qty: [1, 2],
  },
]

/** Multiplicateur de quantité des objets courants selon la rareté du cadeau (0 à 2 ; le légendaire n'en donne pas). */
export const consumableQtyByRarity: readonly number[] = [1, 2, 3]

/** Poids de chaque objet courant par rareté : ils dominent le normal, s'effacent ensuite. */
export const consumableWeightByRarity: readonly number[] = [2, 1.5, 0.6, 0]

/** Part de la quantité qui reste à chaque palier (palier 0, 1, 2) : les objets forts se donnent en moins grand nombre. */
export const consumableQtyByFloor: readonly number[] = [1, 0.7, 0.5]

/** Objets rares : donnés tels quels, dès leur rareté. Les objets uniques déjà possédés sont écartés. */
export interface TreasureSlot {
  readonly ids: readonly ItemId[]
  readonly qty: readonly [number, number]
  readonly weight: number
}

function treasure(weight: number, qty: [number, number], ...ids: ItemId[]): TreasureSlot {
  return { ids, qty, weight }
}

export const treasures: Record<LootRarity, readonly TreasureSlot[]> = {
  0: [],
  1: [
    treasure(2.5, [1, 1], 'oeuf-feu', 'oeuf-eau', 'oeuf-herbe', 'oeuf-psy', 'oeuf-foudre'),
    treasure(1, [1, 1], 'pierre-foutre'),
  ],
  2: [
    treasure(1, [1, 2], 'steroides'),
    treasure(0.7, [1, 1], 'briquet'),
    treasure(0.7, [1, 1], 'bouteille-pisse'),
    treasure(0.7, [1, 1], 'defibrilateur'),
    treasure(1, [1, 2], 'shlag-potion'),
    // Fait suivre la rareté du niveau : puissant mais lent à rentabiliser, donc épique.
    treasure(0.9, [1, 1], 'elixir-odeur'),
    // Anneaux : uniques, écartés une fois possédés.
    treasure(0.8, [1, 1], 'attack-ring'),
    treasure(0.8, [1, 1], 'defense-ring'),
    treasure(0.8, [1, 1], 'vitality-ring'),
    treasure(0.8, [1, 1], 'xp-ring'),
  ],
  3: [
    treasure(1, [1, 1], 'master-shlag'),
    treasure(1, [1, 1], 'chromatic-potion'),
    treasure(1, [1, 1], 'shlag-pure-potion'),
    treasure(0.8, [1, 1], 'fabulous-potion'),
    treasure(1, [1, 1], 'ultra-steroide'),
    treasure(0.8, [1, 1], 'advanced-attack-ring'),
    treasure(0.8, [1, 1], 'advanced-defense-ring'),
    treasure(0.8, [1, 1], 'advanced-vitality-ring'),
    treasure(0.8, [1, 1], 'advanced-xp-ring'),
    treasure(0.6, [1, 1], 'attack-amulet'),
    treasure(0.6, [1, 1], 'defense-amulet'),
    treasure(0.6, [1, 1], 'vitality-amulet'),
    treasure(0.6, [1, 1], 'xp-amulet'),
  ],
}

/**
 * Productions de l'Établi : une boîte ne les donne qu'à qui les a déjà
 * fabriquées une fois. Lancers et cocktails en rare, matos en épique, les
 * pièces les plus fortes en légendaire.
 */
export const craftedTreasures: Record<LootRarity, readonly TreasureSlot[]> = {
  0: [],
  1: [
    treasure(1.2, [1, 2], 'throw-grenade', 'throw-net', 'throw-diploma', 'throw-lid', 'throw-kebab'),
    treasure(0.6, [1, 1], 'cocktail-jaja', 'cocktail-grog', 'cocktail-diabolo', 'cocktail-peche'),
  ],
  2: [
    treasure(0.8, [1, 1], 'nail-bat', 'bin-lid', 'pastis-drip', 'merdant-satchel'),
    treasure(0.6, [1, 1], 'cocktail-cuvee', 'cocktail-elixir'),
  ],
  3: [
    treasure(0.8, [1, 1], 'cofounder-bat', 'armored-lid', 'premium-drip', 'rolling-schoolbag'),
    treasure(0.4, [1, 1], 'turtleneck', 'first-drop'),
  ],
}

/**
 * Master Shlagéballs ajoutées aux boîtes une fois l'anomalie ouverte : c'est
 * la seule balle qui capture au-delà du niveau 150, donc la ressource qui
 * manque le plus. Elles remplacent l'unique Master du palier légendaire
 * (`treasures[3]`) et montent avec la rareté du cadeau.
 */
export const anomalyMasterBalls: Record<LootRarity, { readonly qty: readonly [number, number], readonly weight: number } | null> = {
  0: null,
  1: {
    qty: [1, 2],
    weight: 1.5,
  },
  2: {
    qty: [3, 5],
    weight: 2,
  },
  3: {
    qty: [6, 10],
    weight: 2.5,
  },
}

/**
 * Monnaies : jamais un nombre fixe, toujours un nombre d'« unités de jeu » du
 * joueur (voir `utils/lootEconomy.ts`).
 * - `wins`     : victoires en zone sauvage la plus haute accessible (shlagidolar) ;
 * - `kings`    : récompenses du dernier roi vaincu (shlagidiamond) ;
 * - `minutes`  : minutes de laboratoire (shlagpur, seulement si le labo est débloqué).
 */
export interface CurrencySlot {
  readonly currency: LootCurrency
  readonly unit: 'wins' | 'kings' | 'minutes'
  readonly range: readonly [number, number]
  readonly weight: number
  /** Plancher du montant, pour que le début de partie reste lisible. */
  readonly min: number
}

export const currencies: Record<LootRarity, readonly CurrencySlot[]> = {
  0: [
    {
      currency: 'shlagidolar',
      unit: 'wins',
      range: [10, 20],
      weight: 3,
      min: 20,
    },
  ],
  1: [
    {
      currency: 'shlagidolar',
      unit: 'wins',
      range: [40, 80],
      weight: 3,
      min: 100,
    },
    {
      currency: 'shlagpur',
      unit: 'minutes',
      range: [2, 4],
      weight: 1.5,
      min: 1,
    },
  ],
  2: [
    {
      currency: 'shlagidolar',
      unit: 'wins',
      range: [150, 300],
      weight: 2,
      min: 400,
    },
    {
      currency: 'shlagidiamond',
      unit: 'kings',
      range: [0.4, 0.8],
      weight: 3,
      min: 2,
    },
    {
      currency: 'shlagpur',
      unit: 'minutes',
      range: [6, 12],
      weight: 2,
      min: 3,
    },
  ],
  3: [
    {
      currency: 'shlagidiamond',
      unit: 'kings',
      range: [1.5, 2.5],
      weight: 3,
      min: 5,
    },
    {
      currency: 'shlagpur',
      unit: 'minutes',
      range: [20, 30],
      weight: 3,
      min: 10,
    },
  ],
}
