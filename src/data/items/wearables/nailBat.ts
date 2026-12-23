import type { WearableItem } from '~/type/item'

// @unocss-include
export const nailBat: WearableItem = {
  id: 'nail-bat',
  name: 'data.items.wearables.nailBat.name',
  description: 'data.items.wearables.nailBat.description',
  details: 'data.items.wearables.nailBat.details',
  category: 'utilitaire',
  icon: 'i-game-icons:spiked-bat',
  iconClass: 'text-red-600 dark:text-red-400',
  unique: true,
  wearable: true,
  effectType: 'attack',
  percent: 25,
}
