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
