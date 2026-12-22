import type { Item } from '~/type/item'
import type { DexShlagemon } from '~/type/shlagemon'
import { allItems } from '~/data/items'
import { hideLowerTiers } from '~/utils/shopList'

export interface OwnedEntry {
  key: string
  item: Item
  qty: number
  /** Porteur, pour un exemplaire qui n'est pas dans le sac. */
  holder?: DexShlagemon
}

/** Un exemplaire porté par entrée. */
export function useWornItems() {
  const dex = useShlagedexStore()
  return computed<OwnedEntry[]>(() => dex.shlagemons.flatMap((mon) => {
    const item = mon.heldItemId
      ? allItems.find(i => i.id === mon.heldItemId)
      : undefined
    return item?.wearable
      ? [
          {
            key: `${item.id}:${mon.id}`,
            item,
            qty: 1,
            holder: mon,
          },
        ]
      : []
  }))
}

/** Ne garde que le palier le plus costaud de chaque famille, parmi tout ce qu'on possède. */
export function keepBestTiers<T extends { item: Item }>(entries: T[]): T[] {
  const unique = [
    ...new Map(entries.map(e => [e.item.id, e.item])).values(),
  ]
  const best = new Set(hideLowerTiers(unique).map(i => i.id))
  return entries.filter(e => best.has(e.item.id))
}
