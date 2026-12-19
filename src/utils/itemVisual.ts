import type { Item } from '~/type'
import { ballColors, isBallId } from '~/utils/ball'

/**
 * Clé qui identifie le visuel d'un objet ; deux objets distincts ne doivent jamais la partager.
 * L'affichage lui-même passe par `ItemVisual` (components/item/Visual.vue).
 */
export function itemVisualKey(item: Pick<Item, 'id'> & { icon?: string, iconClass?: string, image?: string }): string {
  if (isBallId(item.id))
    return `ball:${ballColors[item.id].top}|${ballColors[item.id].bottom}`
  return item.icon
    ? `icon:${item.icon}|${item.iconClass ?? ''}`
    : `img:${item.image ?? ''}`
}
