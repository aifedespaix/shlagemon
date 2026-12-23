import type { WearableItem } from '~/type/item'

// @unocss-include
export const merdantSatchel: WearableItem = {
  id: 'merdant-satchel',
  name: 'data.items.wearables.merdantSatchel.name',
  description: 'data.items.wearables.merdantSatchel.description',
  details: 'data.items.wearables.merdantSatchel.details',
  category: 'utilitaire',
  icon: 'i-game-icons:backpack',
  iconClass: 'text-emerald-700 dark:text-emerald-400',
  unique: true,
  wearable: true,
  effectType: 'xp',
  percent: 40,
}
