import type { Item, ItemPerk } from '~/type/item'
import { allItems } from '~/data/items'

/** Bonus `perk` de l'objet porté, en %, 0 sans objet. */
export function itemPerk(itemId: string | null | undefined, perk: ItemPerk): number {
  if (!itemId)
    return 0
  return (allItems.find(i => i.id === itemId) as Item | undefined)?.perks?.[perk] ?? 0
}
