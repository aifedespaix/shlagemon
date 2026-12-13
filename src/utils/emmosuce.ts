import type { Item } from '~/type/item'

/** Niveaux de la cagnotte : points de don cumulés requis. */
export const EMM_THRESHOLDS = [0, 100, 400, 1500, 5000] as const
/** Rayons ouverts à chaque niveau (sur 8). */
export const EMM_SLOTS = [4, 5, 6, 7, 8] as const
/** Remise mini et maxi (%) à chaque niveau. */
export const EMM_DISCOUNTS: readonly (readonly [number, number])[] = [
  [5, 15],
  [8, 25],
  [12, 35],
  [18, 45],
  [25, 60],
]
export const EMM_TOTAL_SLOTS = 8
/** Valeur de don : 30 % de la valeur de l'objet, pour qu'un aller-retour soit toujours perdant. */
export const DONATION_RATE = 0.3

/** Poids de rareté (normal, rare, épique, légendaire) par rayon. */
export const EMM_SLOT_WEIGHTS: readonly (readonly [number, number, number, number])[] = [
  [70, 30, 0, 0],
  [70, 30, 0, 0],
  [70, 30, 0, 0],
  [70, 30, 0, 0],
  [40, 40, 20, 0],
  [30, 40, 25, 5],
  [20, 40, 30, 10],
  [10, 30, 40, 20],
]
/** Quantité maximale en rayon, par rareté. */
const QTY_MAX = [5, 3, 2, 1] as const

export type EmmRarity = 0 | 1 | 2 | 3

function mulberry(seed: number): () => number {
  let a = seed | 0
  return () => {
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Niveau (0-4) pour un total de points de don. */
export function levelFor(points: number): number {
  let lvl = 0
  EMM_THRESHOLDS.forEach((t, i) => {
    if (points >= t)
      lvl = i
  })
  return lvl
}

/** Un objet peut-il passer par la casse ? Les uniques, équipements et objets sans prix restent chez le joueur. */
export function isTradable(item: Item): boolean {
  return !!item.price && !item.unique && !item.wearable && !item.id.startsWith('oeuf-')
}

/** Rareté d'un objet en rayon, déduite de son prix. */
export function itemRarity(item: Item): EmmRarity {
  const price = item.price ?? 0
  if (item.currency === 'shlagidiamond') {
    return price <= 25
      ? 1
      : price <= 100
        ? 2
        : 3
  }
  if (item.currency === 'shlagpur') {
    return price < 1000
      ? 2
      : 3
  }
  if (price < 1000)
    return 0
  if (price < 10000)
    return 1
  if (price < 100000)
    return 2
  return 3
}

/** Points de don d'un objet remis. */
export function donationPoints(item: Item): number {
  if (item.id === 'steroides' || item.id === 'ultra-steroide')
    return 15
  if (item.type === 'evolution')
    return 8
  if (item.currency === 'shlagpur')
    return 15
  if (item.currency === 'shlagidiamond')
    return 8
  const price = item.price ?? 0
  if (price < 200)
    return 1
  if (price < 2000)
    return 3
  if (price < 20000)
    return 12
  return 30
}

export type DonationGroup = 'useless' | 'surplus' | 'useful'

/** Stock à garder avant de parler de surplus. */
export function reserveOf(item: Item): number {
  if (item.type === 'evolution')
    return 1
  if (item.category === 'battle')
    return 10
  return 10
}

/** Range un objet possédé : inutile (aucun Shlagémon ne s'en sert), surplus au-delà de la réserve, utile sinon. */
export function donationGroup(item: Item, qty: number, evolutionUsable: boolean): { group: DonationGroup, donatable: number } {
  if (item.type === 'evolution' && !evolutionUsable)
    return { group: 'useless', donatable: qty }
  const reserve = reserveOf(item)
  if (qty > reserve)
    return { group: 'surplus', donatable: qty - reserve }
  return { group: 'useful', donatable: 0 }
}

export interface ShelfSlot {
  index: number
  itemId: string
  rarity: EmmRarity
  qty: number
  /** Remise en %, fonction du niveau de la cagnotte. */
  discount: number
  /** Prix unitaire remisé, dans la monnaie de l'objet. */
  price: number
  /** Rayon encore fermé à ce niveau, et niveau qui l'ouvre. */
  lockedUntil: number | null
}

/** Clé de l'heure locale (graine de l'étal : recharger ne retire pas). */
export function hourKey(at: number): number {
  const d = new Date(at)
  return Math.floor((at - d.getTimezoneOffset() * 60000) / 3600000)
}

/** Niveau qui ouvre le rayon `index`. */
export function levelOpening(index: number): number {
  return Math.max(0, EMM_SLOTS.findIndex(n => index < n))
}

function pickRarity(weights: readonly number[], r: number): EmmRarity {
  const total = weights.reduce((s, w) => s + w, 0)
  let x = r * total
  for (let i = 0; i < weights.length; i++) {
    x -= weights[i]
    if (x < 0)
      return i as EmmRarity
  }
  return 0
}

/**
 * Étal de l'heure : même résultat pour une heure donnée, quel que soit le moment du calcul.
 * Si une rareté n'a aucun objet, on descend à la rareté inférieure.
 */
export function buildShelf(hour: number, level: number, catalog: readonly Item[]): ShelfSlot[] {
  const byRarity: Item[][] = [[], [], [], []]
  catalog.filter(isTradable).forEach(i => byRarity[itemRarity(i)].push(i))
  const [lo, hi] = EMM_DISCOUNTS[Math.min(level, EMM_DISCOUNTS.length - 1)]
  const open = EMM_SLOTS[Math.min(level, EMM_SLOTS.length - 1)]
  const slots: ShelfSlot[] = []
  for (let k = 0; k < EMM_TOTAL_SLOTS; k++) {
    const rng = mulberry(hour * 131 + k * 7919 + 17)
    // Les 4 tirages sont toujours consommés dans le même ordre : un niveau ne change jamais l'objet.
    const rr = rng()
    const pr = rng()
    const qr = rng()
    const u = rng()
    let rarity = pickRarity(EMM_SLOT_WEIGHTS[k], rr)
    while (rarity > 0 && byRarity[rarity].length === 0)
      rarity = (rarity - 1) as EmmRarity
    const pool = byRarity[rarity]
    const item = pool[Math.floor(pr * pool.length)]
    const qty = 1 + Math.floor(qr * QTY_MAX[rarity])
    const discount = Math.round(lo + u * (hi - lo))
    const price = Math.max(1, Math.round((item.price ?? 1) * (1 - discount / 100)))
    slots.push({
      index: k,
      itemId: item.id,
      rarity,
      qty,
      discount,
      price,
      lockedUntil: k < open
        ? null
        : levelOpening(k),
    })
  }
  return slots
}

/** Secondes avant le prochain réassort. */
export function secondsToRestock(now: number): number {
  const d = new Date(now)
  return 3600 - (d.getMinutes() * 60 + d.getSeconds())
}
