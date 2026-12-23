import type { SpecialDef } from '~/data/emmosuceSpecials'
import type { Item } from '~/type/item'
import { SHARES_DISCOUNT } from '~/data/emmosuceSpecials'
import { lootFamilies } from './lootFloor'
import { itemFamily } from './shopList'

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

/** Pourquoi un objet est jugé inutile : toujours une certitude, jamais une estimation. */
export type UselessReason
  = | { kind: 'evolution' }
    | { kind: 'tier', betterId: string }

export interface UselessContext {
  /** Tous les objets du jeu (pour retrouver les paliers d'une famille). */
  catalog: readonly Item[]
  /** Quantité possédée par objet. */
  owned: (id: string) => number
  /** Pour chaque pierre/objet d'évolution : bases des Shlagémons qu'il fait évoluer. */
  evolutionTargets: ReadonlyMap<string, readonly string[]>
  /** Bases déjà présentes dans le Shlagédex. */
  capturedBaseIds: ReadonlySet<string>
}

/**
 * Un objet est inutile seulement si c'est certain :
 * 1. objet d'évolution dont toutes les évolutions liées sont déjà dans le Shlagédex
 *    (un objet sans aucune évolution liée n'est PAS jugé inutile) ;
 * 2. palier inférieur d'une famille payée en dollars (potions, balls) quand le joueur
 *    possède déjà un palier supérieur. Les autres monnaies ne sont pas comparables.
 * Le plus haut palier possédé n'est donc jamais proposé.
 */
export function uselessReason(item: Item, ctx: UselessContext): UselessReason | null {
  if (item.type === 'evolution') {
    const targets = ctx.evolutionTargets.get(item.id)
    if (targets?.length && targets.every(id => ctx.capturedBaseIds.has(id)))
      return { kind: 'evolution' }
    return null
  }
  const family = itemFamily(item)
  if (!family || (item.currency ?? 'shlagidolar') !== 'shlagidolar')
    return null
  let better: Item | null = null
  for (const other of ctx.catalog) {
    if (other.id === item.id || itemFamily(other) !== family || (other.currency ?? 'shlagidolar') !== 'shlagidolar')
      continue
    if ((other.price ?? 0) > (item.price ?? 0) && ctx.owned(other.id) > 0 && (!better || (other.price ?? 0) > (better.price ?? 0)))
      better = other
  }
  return better
    ? { kind: 'tier', betterId: better.id }
    : null
}

/** Range un objet possédé : inutile (certain), surplus au-delà de la réserve, utile sinon. */
export function donationGroup(item: Item, qty: number, useless: UselessReason | null): { group: DonationGroup, donatable: number } {
  if (useless)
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

/** Objets d'évolution au maximum sur un même étal : ils sont peu nombreux et se ressemblent. */
export const EMM_MAX_EVOLUTION = 2

/** En dessous de ce nombre d'objets, une rareté reviendrait tout le temps sur la même chose. */
const EMM_MIN_POOL = 6

/**
 * Objets encore possibles pour un rayon de la rareté tirée. Si cette rareté est trop
 * maigre (le joueur a dépassé les communs, par exemple), on mélange tout jusqu'à l'épique.
 * Les légendaires ne sortent que sur leur propre tirage, ou en dernier recours.
 */
function candidates(byRarity: readonly Item[][], rarity: EmmRarity, free: (i: Item) => boolean): Item[] {
  const own = byRarity[rarity].filter(free)
  if (own.length && (rarity === 3 || byRarity[rarity].length >= EMM_MIN_POOL))
    return own
  const upToEpic = byRarity.slice(0, 3).flat().filter(free)
  if (upToEpic.length)
    return upToEpic
  return byRarity[3].filter(free)
}

/**
 * Étal de l'heure : même résultat pour une heure donnée, quel que soit le moment du calcul.
 * Un objet n'occupe qu'un rayon, et les objets d'évolution sont limités à `EMM_MAX_EVOLUTION` ;
 * ces règles ne cèdent que si le catalogue est trop petit pour remplir l'étal.
 * Sans aucun objet à vendre, l'étal est vide.
 */
export function buildShelf(hour: number, level: number, catalog: readonly Item[]): ShelfSlot[] {
  const byRarity: Item[][] = [[], [], [], []]
  catalog.filter(isTradable).forEach(i => byRarity[itemRarity(i)].push(i))
  const [lo, hi] = EMM_DISCOUNTS[Math.min(level, EMM_DISCOUNTS.length - 1)]
  const open = EMM_SLOTS[Math.min(level, EMM_SLOTS.length - 1)]
  const slots: ShelfSlot[] = []
  if (byRarity.every(pool => pool.length === 0))
    return slots
  const used = new Set<string>()
  let evolutions = 0
  const unused = (i: Item) => !used.has(i.id)
  const varied = (i: Item) => unused(i) && (i.type !== 'evolution' || evolutions < EMM_MAX_EVOLUTION)
  for (let k = 0; k < EMM_TOTAL_SLOTS; k++) {
    const rng = mulberry(hour * 131 + k * 7919 + 17)
    // Les 4 tirages sont toujours consommés dans le même ordre : un niveau ne change jamais l'objet.
    const rr = rng()
    const pr = rng()
    const qr = rng()
    const u = rng()
    const drawn = pickRarity(EMM_SLOT_WEIGHTS[k], rr)
    let pool = candidates(byRarity, drawn, varied)
    if (!pool.length)
      pool = candidates(byRarity, drawn, unused)
    if (!pool.length) {
      used.clear()
      pool = candidates(byRarity, drawn, unused)
    }
    const item = pool[Math.floor(pr * pool.length)]
    const rarity = itemRarity(item)
    used.add(item.id)
    if (item.type === 'evolution')
      evolutions++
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

/* ───────────── Points de fidélité à l'achat ───────────── */

/** Un achat rapporte le tiers d'un don : même à −60 %, donner reste plus avantageux. */
export const BUY_POINTS_DIVISOR = 3
/** Points d'achat maximum par heure, à part du plafond des dons. */
export const BUY_HOURLY_CAP = 40

/** « Poids » d'un arrivage, sur le même barème que les dons d'objets. */
export function pointsForPrice(price: number): number {
  if (price < 200)
    return 1
  if (price < 2000)
    return 3
  if (price < 20000)
    return 12
  return 30
}

/**
 * Points d'un achat. `thirds` est le reste des achats précédents (en tiers de point) :
 * les petites potions finissent ainsi par compter. `room` est ce qui reste sous le plafond.
 */
export function buyPoints(weight: number, thirds: number, room: number): { points: number, thirds: number } {
  const total = thirds + weight
  return {
    points: Math.min(Math.max(0, room), Math.floor(total / BUY_POINTS_DIVISOR)),
    thirds: total % BUY_POINTS_DIVISOR,
  }
}

/* ───────────── Barème des dons : variété, rendements décroissants, objets recherchés ───────────── */

/** Points de base maximum qu'on peut gagner par heure en donnant (hors bonus des objets recherchés). */
export const HOURLY_CAP = 120
/**
 * Rendement par exemplaire d'un même objet donné dans la journée :
 * 5 premiers à 100 %, jusqu'à 20 à 40 %, jusqu'à 50 à 10 %, ensuite 2 %.
 */
export const DAILY_STEPS: readonly (readonly [number, number])[] = [
  [5, 1],
  [20, 0.4],
  [50, 0.1],
  [Number.POSITIVE_INFINITY, 0.02],
]
/** Durée d'une liste d'objets recherchés, en heures. */
export const WANTED_HOURS = 6
export const WANTED_COUNT = 3
/** Bonus par exemplaire demandé, selon la rareté (normal, rare, épique). */
export const WANTED_BONUS = [40, 90, 160] as const

export interface DonationState {
  /** Points d'achat à déduire, par objet. */
  credit?: Record<string, number>
  /** Heure (hourKey) et points de base déjà gagnés dans cette heure. */
  hour: number
  hourPoints: number
  /** Jour et exemplaires déjà donnés ce jour-là, par objet. */
  day: number
  counts: Readonly<Record<string, number>>
  /** Fenêtre des recherchés et rayons déjà honorés. */
  wantedWindow: number
  wantedClaimed: readonly number[]
}

export interface WantedSlot {
  index: number
  itemId: string
  qty: number
  bonus: number
  claimed: boolean
}

export const dayOf = (hour: number): number => Math.floor(hour / 24)
export const wantedWindowOf = (hour: number): number => Math.floor(hour / WANTED_HOURS)

/** Multiplicateur du (n+1)ᵉ exemplaire donné du jour. */
export function dailyMultiplier(already: number): number {
  for (const [limit, mult] of DAILY_STEPS) {
    if (already < limit)
      return mult
  }
  return DAILY_STEPS[DAILY_STEPS.length - 1][1]
}

/**
 * Objets recherchés de la fenêtre : même liste pour tout le monde et à chaque rechargement.
 * @param window Fenêtre de renouvellement (voir `wantedWindowOf`).
 * @param candidates Objets plausibles pour le joueur (boutiques débloquées, sac).
 * @param claimed Rayons déjà honorés.
 */
export function buildWanted(window: number, candidates: readonly Item[], claimed: readonly number[] = []): WantedSlot[] {
  const pool = candidates
    .filter(i => isTradable(i) && i.currency !== 'shlagpur' && i.type !== 'evolution' && itemRarity(i) <= 2)
    .sort((a, b) => a.id.localeCompare(b.id))
  const out: WantedSlot[] = []
  const used = new Set<string>()
  const rng = mulberry(window * 2654435 + 99)
  for (let k = 0; k < WANTED_COUNT && used.size < pool.length; k++) {
    let item = pool[Math.floor(rng() * pool.length)]
    while (used.has(item.id))
      item = pool[(pool.indexOf(item) + 1) % pool.length]
    used.add(item.id)
    const rarity = itemRarity(item) as 0 | 1 | 2
    const qty = rarity === 0
      ? 3
      : rarity === 1
        ? 2
        : 1
    out.push({
      index: k,
      itemId: item.id,
      qty,
      bonus: WANTED_BONUS[rarity] * qty,
      claimed: claimed.includes(k),
    })
  }
  return out
}

export interface DonationQuote {
  /** Points ajoutés à la cagnotte (base plafonnée + bonus). */
  points: number
  bonus: number
  /** Points de base perdus à cause du plafond horaire. */
  lost: number
  /** Rayons recherchés honorés par ce don. */
  claimed: number[]
}

/** Calcule ce que rapporte un don, sans rien modifier. L'état est lu à la date de `hour`. */
export function quoteDonation(
  entries: readonly { item: Item, qty: number }[],
  state: DonationState,
  wanted: readonly WantedSlot[],
  hour: number,
): DonationQuote {
  const counts = state.day === dayOf(hour)
    ? state.counts
    : {}
  const done = state.hour === hour
    ? state.hourPoints
    : 0
  let raw = 0
  for (const { item, qty } of entries) {
    const pts = donationPoints(item)
    const base = counts[item.id] ?? 0
    let own = 0
    for (let i = 0; i < qty; i++)
      own += pts * dailyMultiplier(base + i)
    // Les points déjà touchés à l'achat de cet objet sont déduits : pas de boucle acheter puis redonner.
    raw += own - Math.min(own, state.credit?.[item.id] ?? 0)
  }
  const room = Math.max(0, HOURLY_CAP - done)
  const capped = Math.min(raw, room)
  let bonus = 0
  const claimed: number[] = []
  for (const w of wanted) {
    if (w.claimed)
      continue
    const given = entries.find(e => e.item.id === w.itemId)?.qty ?? 0
    if (given >= w.qty) {
      bonus += w.bonus
      claimed.push(w.index)
    }
  }
  return {
    points: Math.round(capped) + bonus,
    bonus,
    lost: Math.round(raw - capped),
    claimed,
  }
}

/** Secondes avant le renouvellement de la liste des objets recherchés. */
export function secondsToWantedChange(now: number): number {
  const d = new Date(now)
  const hoursLeft = WANTED_HOURS - 1 - (hourKey(now) % WANTED_HOURS)
  return hoursLeft * 3600 + 3600 - (d.getMinutes() * 60 + d.getSeconds())
}

/* ───────────── Paliers calés sur le joueur ───────────── */

/**
 * Ne garde, dans chaque famille à paliers (potions, balls), que le palier que
 * le joueur possède ou peut acheter au mieux : normal, super ou hyper, jamais
 * les autres. Même règle que le plancher des loot boxes (`floorIndexes`).
 * Une famille sans palier connu reste au palier normal.
 */
export function tierCatalog(catalog: readonly Item[], floors: Readonly<Record<string, number>>): Item[] {
  const keep = new Set<string>()
  const drop = new Set<string>()
  for (const [family, ladder] of Object.entries(lootFamilies)) {
    const best = Math.max(0, floors[family] ?? -1)
    ladder.forEach((id, i) => {
      if (i === best)
        keep.add(id)
      else
        drop.add(id)
    })
  }
  return catalog.filter(i => !drop.has(i.id) || keep.has(i.id))
}

/* ───────────── Arrivages (articles rares des niveaux 1 à 4) ───────────── */

/** Prix en Shlagidollars d'un arrivage, `winValue` étant ce que vaut une victoire. */
export function specialPrice(def: SpecialDef, winValue: number, sharePrice: number): number {
  if (def.reward.kind === 'shares')
    return Math.ceil(def.reward.count * sharePrice * (1 - SHARES_DISCOUNT))
  return Math.max(def.floor, Math.round(def.victories * winValue))
}

/** Un arrivage est-il ouvert au niveau de cagnotte donné ? */
export function specialOpen(def: SpecialDef, level: number): boolean {
  return level >= def.level
}

/** Types d'œufs d'un pack (hors psy), tirés au hasard. */
export const PACK_EGGS = [
  'oeuf-feu',
  'oeuf-eau',
  'oeuf-herbe',
  'oeuf-foudre',
] as const

/** Contenu d'un pack d'œufs : `psy` œufs psy puis le reste au hasard parmi les quatre autres types. */
export function rollEggPack(count: number, psy: number, rng: () => number = Math.random): Record<string, number> {
  const out: Record<string, number> = {}
  if (psy > 0)
    out['oeuf-psy'] = psy
  for (let i = psy; i < count; i++) {
    const id = PACK_EGGS[Math.floor(rng() * PACK_EGGS.length)]
    out[id] = (out[id] ?? 0) + 1
  }
  return out
}
