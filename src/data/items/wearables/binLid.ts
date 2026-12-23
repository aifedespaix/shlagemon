import type { WearableItem } from '~/type/item'

// @unocss-include
export const binLid: WearableItem = {
  id: 'bin-lid',
  name: 'data.items.wearables.binLid.name',
  description: 'data.items.wearables.binLid.description',
  details: 'data.items.wearables.binLid.details',
  category: 'utilitaire',
  icon: 'i-game-icons:trash-can',
  iconClass: 'text-slate-600 dark:text-slate-400',
  unique: true,
  wearable: true,
  effectType: 'defense',
  percent: 30,
}
