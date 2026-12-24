import type { WearableItem } from '~/type/item'

const KEY = 'data.items.wearables.craftGear'

/** Matos qu'on n'obtient qu'à l'Établi : au-delà de tout ce qui se trouve ou s'achète. */
// @unocss-include
function gear(id: string, key: string, icon: string, iconClass: string, effectType: WearableItem['effectType'], percent: number): WearableItem {
  return {
    id,
    name: `${KEY}.${key}.name`,
    description: `${KEY}.${key}.description`,
    details: `${KEY}.${key}.details`,
    category: 'utilitaire',
    icon,
    iconClass,
    unique: true,
    wearable: true,
    effectType,
    percent,
  }
}

export const cofounderBat = gear('cofounder-bat', 'cofounderBat', 'i-game-icons:flanged-mace', 'text-red-600 dark:text-red-400', 'attack', 60)
export const armoredLid = gear('armored-lid', 'armoredLid', 'i-game-icons:checked-shield', 'text-blue-600 dark:text-blue-400', 'defense', 60)
export const premiumDrip = gear('premium-drip', 'premiumDrip', 'i-game-icons:medical-drip', 'text-emerald-600 dark:text-emerald-400', 'vitality', 60)
export const rollingSchoolbag = gear('rolling-schoolbag', 'rollingSchoolbag', 'i-game-icons:school-bag', 'text-violet-600 dark:text-violet-400', 'xp', 60)
export const turtleneck = gear('turtleneck', 'turtleneck', 'i-game-icons:t-shirt', 'text-slate-600 dark:text-slate-300', 'defense', 80)
export const firstDrop = gear('first-drop', 'firstDrop', 'i-game-icons:drop', 'text-rose-600 dark:text-rose-400', 'attack', 80)

export const craftGear: WearableItem[] = [
  cofounderBat,
  armoredLid,
  premiumDrip,
  rollingSchoolbag,
  turtleneck,
  firstDrop,
]
