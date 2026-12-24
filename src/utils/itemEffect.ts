import type { Item } from '~/type/item'

/** La description d'un objet, suivie de son bonus quand le texte ne le chiffre pas. */
export function itemEffect(item: Item, t: (key: string) => string): string {
  const text = t(item.description)
  return 'percent' in item && !text.includes('%')
    ? `${text} +${item.percent} %`
    : text
}
