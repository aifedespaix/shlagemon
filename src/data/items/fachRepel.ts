import type { Item } from '~/type/item'

/**
 * Répulsif Fâchiste : vendu au labo (Full Schlag Pur). Pendant 10 minutes, aucun
 * roi ni reine contaminé n'attaque. Les durées s'additionnent ; la potion
 * automatique peut le renouveler (voir stores/ambush.ts).
 */
export const fachRepel: Item = {
  id: 'fach-repel',
  name: 'data.items.fachRepel.name',
  description: 'data.items.fachRepel.description',
  details: 'data.items.fachRepel.details',
  price: 25,
  currency: 'shlagpur',
  category: 'actif',
  icon: 'i-game-icons:shield-echoes',
  iconClass: 'text-fuchsia-500 dark:text-fuchsia-400',
}
