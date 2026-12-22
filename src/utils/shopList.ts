import type { Item, ItemCategory } from '~/type/item'

export type ShopSort = 'logical' | 'priceAsc' | 'priceDesc' | 'name'

/** Ordre des catégories dans la boutique. */
export const SHOP_CATEGORY_ORDER: ItemCategory[] = [
  'battle',
  'actif',
  'passif',
  'utilitaire',
  'activable',
]

/** Ordre des familles d'objets (soin, stats, capture, équipement…). */
const FAMILY_ORDER = [
  'heal',
  'attack',
  'defense',
  'vitality',
  'xp',
  'capture',
  'ball',
  'evolution',
  'wear:attack',
  'wear:defense',
  'wear:vitality',
  'wear:xp',
]

/**
 * Famille d'un objet : les objets d'une même famille sont des paliers du même
 * effet (normale < super < hyper). Retourne null si l'objet n'a pas de palier.
 */
export function itemFamily(item: Item): string | null {
  if ('catchBonus' in item)
    return 'ball'
  if ('effectType' in item)
    return `wear:${String((item as { effectType: string }).effectType)}`
  // Les objets sans puissance (ex. pierres d'évolution) ne sont pas des paliers.
  if (item.type && typeof item.power === 'number')
    return item.type
  return null
}

function groupKey(item: Item): string | null {
  const fam = itemFamily(item)
  return fam
    ? `${fam}|${item.currency ?? 'shlagidolar'}|${item.category ?? ''}`
    : null
}

function familyRank(item: Item): number {
  const fam = itemFamily(item) ?? (item.type ?? '')
  const idx = FAMILY_ORDER.indexOf(fam)
  return idx === -1
    ? FAMILY_ORDER.length
    : idx
}

function categoryRank(item: Item): number {
  const idx = SHOP_CATEGORY_ORDER.indexOf((item.category ?? 'utilitaire') as ItemCategory)
  return idx === -1
    ? SHOP_CATEGORY_ORDER.length
    : idx
}

/** Retire les versions inférieures lorsqu'une version plus chère de la même famille est en vente. */
export function hideLowerTiers(items: Item[]): Item[] {
  const best = new Map<string, number>()
  for (const item of items) {
    const key = groupKey(item)
    if (key)
      best.set(key, Math.max(best.get(key) ?? 0, item.price ?? 0))
  }
  return items.filter((item) => {
    const key = groupKey(item)
    return !key || (item.price ?? 0) >= (best.get(key) ?? 0)
  })
}

/** Nombre d'objets que `hideLowerTiers` retirerait. */
export function countLowerTiers(items: Item[]): number {
  return items.length - hideLowerTiers(items).length
}

export function sortShopItems(items: Item[], sort: ShopSort, nameOf: (item: Item) => string): Item[] {
  const byName = (a: Item, b: Item) => nameOf(a).localeCompare(nameOf(b))
  const list = items.slice()
  switch (sort) {
    case 'priceAsc':
      return list.sort((a, b) => (a.price ?? 0) - (b.price ?? 0) || byName(a, b))
    case 'priceDesc':
      return list.sort((a, b) => (b.price ?? 0) - (a.price ?? 0) || byName(a, b))
    case 'name':
      return list.sort(byName)
    default:
      return list.sort((a, b) =>
        categoryRank(a) - categoryRank(b)
        || familyRank(a) - familyRank(b)
        || (a.currency ?? '').localeCompare(b.currency ?? '')
        || (a.price ?? 0) - (b.price ?? 0)
        || byName(a, b),
      )
  }
}

export function normalize(s: string) {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
}

export function matchesSearch(item: Item, query: string, nameOf: (item: Item) => string): boolean {
  const q = normalize(query.trim())
  if (!q)
    return true
  return normalize(nameOf(item)).includes(q)
}

/** Prépare la requête une fois pour toutes (sans accents, minuscule). */
export function normalizeQuery(query: string): string {
  return normalize(query.trim())
}

/**
 * Filtre des entrées d'inventaire par nom, avec un index de noms déjà normalisés.
 * Une requête vide renvoie la liste inchangée.
 */
export function filterBySearchIndex<T extends { item: Item }>(
  entries: T[],
  query: string,
  index: Map<string, string>,
): T[] {
  const q = normalizeQuery(query)
  if (!q)
    return entries
  return entries.filter(e => (index.get(e.item.id) ?? '').includes(q))
}
