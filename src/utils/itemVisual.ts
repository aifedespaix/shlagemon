import type { Item } from '~/type'
import { ballHues } from '~/utils/ball'

/**
 * Source unique du visuel d'un objet : toute vue qui affiche un objet
 * (inventaire, boutique, loot box, raccourcis) doit passer par ici.
 * Les balls partagent un même sprite et ne se distinguent que par leur teinte.
 */
export function itemFilter(item: Pick<Item, 'id'>): Record<string, string> {
  const hue = (ballHues as Record<string, string>)[item.id]
  return hue
    ? { filter: `hue-rotate(${hue})` }
    : {}
}

/** Clé qui identifie le visuel d'un objet ; deux objets distincts ne doivent jamais la partager. */
export function itemVisualKey(item: Pick<Item, 'id'> & { icon?: string, iconClass?: string, image?: string }): string {
  const base = item.icon
    ? `icon:${item.icon}|${item.iconClass ?? ''}`
    : `img:${item.image ?? ''}`
  return `${base}|${itemFilter(item).filter ?? ''}`
}
