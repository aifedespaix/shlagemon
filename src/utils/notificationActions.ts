import type { NotificationAction, NotificationPanelTarget } from '~/type/notification'
import type { VillageZone } from '~/type/zone'
import { zonesData } from '~/data/zones'
import { i18n } from '~/modules/i18n'

/** Point of interest a notification can send the player to. */
export type NotificationPoi = 'poulailler' | 'breeding' | 'dojo' | 'factory' | 'arena' | 'laboratory' | 'bar' | 'shop' | 'restHome' | 'couch'

/** First village holding a point of interest of the given type. */
export function villageWithPoi(poi: NotificationPoi): VillageZone | undefined {
  return zonesData.find((zone): zone is VillageZone =>
    zone.type === 'village'
    && Object.values(zone.pois).some(p => p.type === poi),
  )
}

/** Shortcut that travels to the village of a point of interest, with the usual trip animation. */
export function travelAction(poi: NotificationPoi): NotificationAction | undefined {
  const village = villageWithPoi(poi)
  if (!village)
    return undefined
  const { t } = i18n.global
  return {
    kind: 'travel',
    zoneId: village.id,
    label: t('stores.notifications.action.travel', {
      zone: t(village.name),
    }),
  }
}

/** Shortcut to the village (with an arena) attached to a wild zone. */
export function arenaTravelAction(wildZoneId: string): NotificationAction | undefined {
  const village = zonesData.find((zone): zone is VillageZone =>
    zone.type === 'village'
    && zone.attachedTo === wildZoneId
    && Object.values(zone.pois).some(p => p.type === 'arena'),
  )
  return village
    ? travelToZoneAction(village.id)
    : undefined
}

/** Shortcut that travels to a given zone. */
export function travelToZoneAction(zoneId: string): NotificationAction | undefined {
  const zone = zonesData.find(z => z.id === zoneId)
  if (!zone)
    return undefined
  const { t } = i18n.global
  return {
    kind: 'travel',
    zoneId,
    label: t('stores.notifications.action.travel', {
      zone: t(zone.name),
    }),
  }
}

/** Shortcut that opens a panel (inventory, achievements, dex, map or the loot box manager), on a given inventory tab if any. */
export function openAction(target: NotificationPanelTarget, tab?: string): NotificationAction {
  return {
    kind: 'open',
    target,
    ...(tab
      ? { tab }
      : {}),
    label: i18n.global.t(`stores.notifications.action.open.${target}`),
  }
}
