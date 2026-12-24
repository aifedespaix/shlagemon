import type { Zone } from '~/type'
import { eggTypeMap } from '~/constants/egg'
import { allItems } from '~/data/items'
import { getMiniGame } from '~/data/minigames'
import { i18n } from '~/modules/i18n'

export interface VillagePlace {
  id: string
  /** Icon class (UnoCSS). */
  icon: string
  /** Translated name of the place. */
  label: string
  /** Extra detail, such as the mini-game name and its egg. */
  detail?: string
}

/** Order, icon and ZoneActions i18n key of each place a village can hold. */
const PLACES: { poi: string, icon: string, key: string }[] = [
  { poi: 'shop', icon: 'i-carbon:shopping-bag', key: 'shop' },
  { poi: 'arena', icon: 'i-mdi:sword-cross', key: 'arena' },
  { poi: 'minigame', icon: 'i-carbon:game-console', key: 'minigame' },
  { poi: 'dojo', icon: 'i-mdi:school', key: 'dojo' },
  { poi: 'breeding', icon: 'i-mdi:heart-plus', key: 'breeding' },
  { poi: 'poulailler', icon: 'i-game-icons:bird-house', key: 'henhouse' },
  { poi: 'bar', icon: 'i-mdi:desktop-classic', key: 'bar' },
  { poi: 'factory', icon: 'i-mdi:factory', key: 'factory' },
  { poi: 'casino', icon: 'i-mdi:slot-machine', key: 'casino' },
  { poi: 'emmosuce', icon: 'i-mdi:recycle', key: 'emmosuce' },
  { poi: 'restHome', icon: 'i-mdi:bed', key: 'restHome' },
  { poi: 'couch', icon: 'i-mdi:sofa', key: 'couch' },
  { poi: 'palombiere', icon: 'i-game-icons:whistle', key: 'palombiere' },
  { poi: 'nightclub', icon: 'i-mdi:music', key: 'nightclub' },
  { poi: 'workbench', icon: 'i-game-icons:anvil', key: 'workbench' },
  { poi: 'laboratory', icon: 'i-mdi:flask', key: 'laboratory' },
]

/** Egg item given by a mini-game when it is won, if any. */
export function miniGameEgg(miniGameId?: string) {
  const def = miniGameId
    ? getMiniGame(miniGameId)
    : undefined
  if (def?.reward.type !== 'item')
    return undefined
  const itemId = def.reward.itemId as string
  if (!(itemId in eggTypeMap))
    return undefined
  const item = allItems.find(i => i.id === itemId)
  return item
    ? { itemId: itemId as keyof typeof eggTypeMap, item, type: eggTypeMap[itemId as keyof typeof eggTypeMap] }
    : undefined
}

/** Everything a village holds, in a fixed order; empty for wild zones. */
export function getVillagePlaces(zone: Zone): VillagePlace[] {
  if (zone.type !== 'village')
    return []
  const t = i18n.global.t as (key: string) => string
  const places: VillagePlace[] = []
  for (const { poi, icon, key } of PLACES) {
    const found = zone.pois[poi]
    if (!found)
      continue
    const place: VillagePlace = {
      id: poi,
      icon,
      label: t(`components.village.ZoneActions.${key}`),
    }
    if (poi === 'minigame') {
      const def = found.miniGame
        ? getMiniGame(found.miniGame)
        : undefined
      if (def) {
        place.label = t(def.name)
        const egg = miniGameEgg(def.id)
        if (egg)
          place.detail = t(egg.item.name)
      }
    }
    places.push(place)
  }
  return places
}
