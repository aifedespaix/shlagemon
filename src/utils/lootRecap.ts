import type { LootGift, LootOpening } from '~/type/lootbox'

/**
 * Regroupe les cadeaux de plusieurs boîtes : un même objet (ou une même
 * monnaie) est additionné, la rareté retenue est la plus haute. Rendu du plus
 * rare au moins rare, puis par quantité décroissante.
 */
export function mergeGifts(openings: readonly LootOpening[]): LootGift[] {
  const merged = new Map<string, LootGift>()
  for (const { gifts } of openings) {
    for (const g of gifts) {
      const key = g.kind === 'item'
        ? `i:${g.id}`
        : g.kind === 'cosmetic'
          ? `k:${g.id}`
          : `c:${g.currency}`
      const prev = merged.get(key)
      merged.set(key, prev
        ? {
            ...prev,
            qty: prev.qty + g.qty,
            rarity: Math.max(prev.rarity, g.rarity) as LootGift['rarity'],
          }
        : g)
    }
  }
  return [
    ...merged.values(),
  ].sort((a, b) => b.rarity - a.rarity || b.qty - a.qty)
}
