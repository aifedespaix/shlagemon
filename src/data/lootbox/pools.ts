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
  /** Niveau de zone sauvage à partir duquel l'objet sert à quelque chose. */
  readonly minLevel?: number
}

function treasure(weight: number, qty: [number, number], minLevel: number, ...ids: ItemId[]): TreasureSlot {
  return { ids, qty, weight, minLevel }
}

/**
 * Objets d'évolution : ils ne servent qu'une fois. Une boîte ne les donne que
 * tant qu'un Shlagémon du joueur en a besoin, et un seul à la fois.
 */
export const EVOLUTION_ITEMS: ReadonlySet<string> = new Set<ItemId>([
  'pierre-foutre',
  'steroides',
  'briquet',
  'bouteille-pisse',
  'defibrilateur',
  'ultra-steroide',
])

/**
 * Règle : ce qui s'achète régulièrement en boutique n'est jamais légendaire.
 * Le légendaire est réservé à ce qui ne se trouve pas au comptoir : potion
 * chromatique, chefs-d'œuvre de l'Établi, cosmétiques et gros magots.
 */
export const treasures: Record<LootRarity, readonly TreasureSlot[]> = {
  0: [],
  1: [
    treasure(2.5, [1, 1], 1, 'oeuf-feu', 'oeuf-eau', 'oeuf-herbe', 'oeuf-psy', 'oeuf-foudre'),
    treasure(1, [1, 1], 20, 'pierre-foutre'),
  ],
  2: [
    treasure(1, [1, 1], 30, 'steroides'),
    treasure(0.7, [1, 1], 30, 'briquet'),
    treasure(0.7, [1, 1], 30, 'bouteille-pisse'),
    treasure(0.7, [1, 1], 30, 'defibrilateur'),
    treasure(1, [2, 3], 40, 'shlag-potion'),
    // Fait suivre la rareté du niveau : puissant mais lent à rentabiliser, donc épique.
    treasure(0.9, [1, 1], 1, 'elixir-odeur'),
    treasure(1.2, [2, 4], 40, 'master-shlag'),
    treasure(0.8, [2, 4], 60, 'shlag-pure-potion'),
    treasure(0.8, [1, 1], 60, 'ultra-steroide'),
    treasure(0.6, [1, 2], 80, 'fabulous-potion'),
    // Anneaux : uniques, écartés une fois possédés.
    treasure(0.8, [1, 1], 1, 'attack-ring'),
    treasure(0.8, [1, 1], 1, 'defense-ring'),
    treasure(0.8, [1, 1], 1, 'vitality-ring'),
    treasure(0.8, [1, 1], 1, 'xp-ring'),
  ],
  3: [
    treasure(2, [1, 2], 1, 'chromatic-potion'),
  ],
}

/**
 * Productions de l'Établi : une boîte ne les donne qu'à qui les a déjà
 * fabriquées une fois. Lancers et cocktails en rare, matos et anneaux avancés
 * en épique, chefs-d'œuvre, brevets et amulettes en légendaire.
 */
export const craftedTreasures: Record<LootRarity, readonly TreasureSlot[]> = {
  0: [],
  1: [
    treasure(1.2, [1, 2], 1, 'throw-grenade', 'throw-net', 'throw-diploma', 'throw-lid', 'throw-kebab'),
    treasure(0.6, [1, 1], 1, 'cocktail-jaja', 'cocktail-grog', 'cocktail-diabolo', 'cocktail-peche'),
  ],
  2: [
    treasure(0.8, [1, 1], 1, 'nail-bat', 'bin-lid', 'pastis-drip', 'merdant-satchel'),
    treasure(0.6, [1, 1], 1, 'advanced-attack-ring', 'advanced-defense-ring', 'advanced-vitality-ring', 'advanced-xp-ring'),
  ],
  3: [
    treasure(1.2, [1, 1], 1, 'cofounder-bat', 'armored-lid', 'premium-drip', 'rolling-schoolbag'),
    treasure(0.8, [1, 1], 1, 'attack-amulet', 'defense-amulet', 'vitality-amulet', 'xp-amulet'),
    treasure(0.5, [1, 1], 1, 'turtleneck', 'first-drop'),
    treasure(0.6, [2, 3], 1, 'cocktail-cuvee', 'cocktail-elixir'),
  ],
}

/**
 * Une fois l'anomalie ouverte, ce qui sert tous les jours contre les niveaux
 * 150+ devient courant : ces entrées remplacent celles de `treasures`.
 */
export const anomalyCommons: Record<LootRarity, readonly TreasureSlot[]> = {
  0: [
    treasure(2, [1, 2], 1, 'master-shlag'),
  ],
  1: [
    treasure(2.5, [3, 5], 1, 'master-shlag'),
    treasure(1, [2, 4], 1, 'shlag-pure-potion'),
    treasure(0.6, [1, 2], 1, 'fabulous-potion'),
  ],
  2: [],
  3: [],
}

/** Poids d'un cosmétique encore manquant parmi les cadeaux légendaires. */
export const COSMETIC_WEIGHT = 1.3

/**
 * Monnaies : jamais un nombre fixe quand l'économie du joueur grandit, mais un
 * nombre d'« unités de jeu » (voir `utils/lootEconomy.ts`).
 * - `wins`    : victoires en zone sauvage la plus haute accessible (shlagidolar) ;
 * - `kings`   : récompenses du dernier roi vaincu (shlagidiamond) ;
 * - `minutes` : minutes de laboratoire (shlagpur, seulement si le labo est débloqué) ;
 * - `chips`   : jetons du casino, en nombre fixe (leur valeur suit déjà le niveau) ;
 * - `shares`  : victoires converties en Étron Coins au cours du jour.
 */
export interface CurrencySlot {
  readonly currency: LootCurrency
  readonly unit: 'wins' | 'kings' | 'minutes' | 'chips' | 'shares'
  readonly range: readonly [number, number]
  readonly weight: number
  /** Plancher du montant, pour que le début de partie reste lisible. */
  readonly min: number
}

function money(currency: LootCurrency, unit: CurrencySlot['unit'], range: [number, number], weight: number, min: number): CurrencySlot {
  return { currency, unit, range, weight, min }
}

export const currencies: Record<LootRarity, readonly CurrencySlot[]> = {
  0: [
    money('shlagidolar', 'wins', [10, 20], 3, 20),
  ],
  1: [
    money('shlagidolar', 'wins', [40, 80], 3, 100),
    money('shlagpur', 'minutes', [2, 4], 1.5, 1),
    money('chips', 'chips', [80, 150], 1, 80),
  ],
  2: [
    money('shlagidolar', 'wins', [150, 300], 1.5, 400),
    money('shlagidiamond', 'kings', [0.4, 0.8], 2, 2),
    money('shlagpur', 'minutes', [6, 12], 1.5, 3),
    money('chips', 'chips', [300, 600], 1.2, 300),
    money('etron', 'shares', [50, 100], 1.2, 2),
  ],
  3: [
    money('shlagidolar', 'wins', [400, 700], 2, 2000),
    money('shlagidiamond', 'kings', [2, 3.5], 2, 10),
    money('shlagpur', 'minutes', [30, 50], 2, 20),
    money('chips', 'chips', [2000, 3000], 1.5, 2000),
    money('etron', 'shares', [300, 500], 1.5, 10),
  ],
}
