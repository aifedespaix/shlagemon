import type { Item } from '~/type/item'
import { bouillie, cocktails } from '~/data/items/cocktails'

/** Effets qu'une potion (ou un dopant) peut avoir en combat. */
const POTION_TYPES = [
  'defense',
  'attack',
  'capture',
  'xp',
  'vitality',
]

/**
 * Whether an item is something you drink or throw as a potion: heals, stat
 * boosts and bar drinks. None of them can be used while an arena is open.
 *
 * @param item - Item to test.
 */
export function isPotion(item: Item): boolean {
  if (item.id === bouillie.id || cocktails.some(drink => drink.id === item.id))
    return true
  if (item.category === 'battle')
    return item.type === 'heal'
  return item.category === 'passif' && !!item.type && POTION_TYPES.includes(item.type)
}
