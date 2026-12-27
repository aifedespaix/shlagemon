import type { Item } from '~/type/item'

/** La description d'un objet, suivie de son bonus quand le texte ne le chiffre pas. */
export function itemEffect(item: Item, t: (key: string) => string): string {
  const text = t(item.description)
  // Matos : `percent`. Potions de stat : `power`.
  const bonus = 'percent' in item
    ? item.percent
    : 'power' in item
      ? item.power
      : undefined
  return bonus && !text.includes('%')
    ? `${text} +${bonus} %`
    : text
}

/**
 * Ce que fait un objet porté, pour le moment de le choisir : le bonus chiffré tiré
 * des données (le texte du matos fabriqué n'est souvent qu'une blague), sinon
 * l'explication de l'objet.
 */
export function wearableEffect(item: Item, t: (key: string, params: Record<string, unknown>) => string): string {
  if ('effectType' in item && 'percent' in item)
    return t(`data.items.wearableStat.${item.effectType}`, { percent: item.percent })
  return item.details
    ? t(item.details, item.detailsParams ?? {})
    : t(item.description, item.descriptionParams ?? {})
}
