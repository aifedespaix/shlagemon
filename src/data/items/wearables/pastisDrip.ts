import type { WearableItem } from '~/type/item'

// @unocss-include
export const pastisDrip: WearableItem = {
  id: 'pastis-drip',
  name: 'data.items.wearables.pastisDrip.name',
  description: 'data.items.wearables.pastisDrip.description',
  details: 'data.items.wearables.pastisDrip.details',
  category: 'utilitaire',
  icon: 'i-game-icons:drink-me',
  iconClass: 'text-yellow-600 dark:text-yellow-400',
  unique: true,
  wearable: true,
  effectType: 'vitality',
  percent: 30,
}
