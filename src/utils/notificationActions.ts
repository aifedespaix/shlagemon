import type { NotificationAction, NotificationPanelTarget } from '~/type/notification'
import type { VillageZone } from '~/type/zone'
import { getArenaByZoneId } from '~/data/arenas'
import { zonesData } from '~/data/zones'
import { i18n } from '~/modules/i18n'

/** Point of interest a notification can send the player to. */
export type NotificationPoi = 'poulailler' | 'breeding' | 'dojo' | 'factory' | 'arena' | 'laboratory' | 'bar' | 'shop' | 'restHome' | 'couch' | 'emmosuce' | 'casino' | 'minigame' | 'palombiere' | 'workbench' | 'nightclub'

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

/** Shortcut that opens the sheet of one Shlagémon. */
export function openShlagemonAction(mon: { id: string }): NotificationAction {
  return {
    ...openAction('shlagemon'),
    ref: mon.id,
  }
}

/** Shortcut that opens the achievements and shows one of them (scroll + short highlight). */
export function openAchievementAction(id: string): NotificationAction {
  return {
    ...openAction('achievements'),
    ref: id,
  }
}

/**
 * Shortcut to the village with a point of interest that is the closest to the
 * current zone and that the player can reach; falls back to the first village
 * with that point when none is reachable (the shortcut is then disabled and says why).
 */
export function nearestTravelAction(poi: NotificationPoi): NotificationAction | undefined {
  const villages = zonesData.filter((zone): zone is VillageZone =>
    zone.type === 'village'
    && Object.values(zone.pois).some(p => p.type === poi)
    && (poi !== 'arena' || isArenaOpen(zone.id)),
  )
  if (!villages.length)
    return undefined
  const here = zonesData.findIndex(z => z.id === useZoneStore().currentId)
  const reachable = villages.filter(isZoneReachable)
  const best = (reachable.length ? reachable : villages)
    .map(v => ({
      v,
      d: Math.abs(zonesData.indexOf(v) - here),
    }))
    .sort((a, b) => a.d - b.d)[0]
    .v
  return travelToZoneAction(best.id)
}

/** Whether the arena of a village accepts the player (previous badge included). */
function isArenaOpen(villageId: string): boolean {
  const arena = getArenaByZoneId(villageId)
  return !!arena && (!arena.requiredBadgeId || usePlayerStore().hasBadge(arena.requiredBadgeId))
}

/** Whether the player has unlocked a zone (same rule as the map). */
export function isZoneReachable(zone: { id: string }): boolean {
  const target = zonesData.find(z => z.id === zone.id)
  if (!target)
    return false
  const { canAccess } = useZoneAccess(toRef(useShlagedexStore(), 'highestLevel'))
  return canAccess(target)
}

/**
 * Why a shortcut cannot be used right now (translated), or `undefined` when it can.
 * Reactive: reads the stores directly, so it can be called from a computed.
 */
export function actionBlockedReason(action: NotificationAction | undefined): string | undefined {
  if (!action)
    return undefined
  const { t } = i18n.global
  const k = 'stores.notifications.blocked'
  const lock = useFeatureLockStore()
  if (action.kind === 'travel') {
    if (useZoneStore().currentId === action.zoneId)
      return undefined
    if (useArenaStore().inBattle || ['trainerBattle', 'arena'].includes(useMainPanelStore().current as string))
      return t(`${k}.fight`)
    if (useZoneTravelStore().active)
      return t(`${k}.travelling`)
    if (lock.areZonesLocked)
      return t(`${k}.locked`)
    if (!isZoneReachable({ id: action.zoneId }))
      return t(`${k}.zoneUnreachable`)
    return undefined
  }
  switch (action.target) {
    case 'inventory':
      return lock.isInventoryLocked
        ? t(`${k}.locked`)
        : undefined
    case 'achievements':
      return lock.areAchievementsLocked
        ? t(`${k}.locked`)
        : undefined
    case 'dex':
      return lock.isShlagedexReadable
        ? undefined
        : t(`${k}.locked`)
    case 'multiExp':
      return lock.isShlagedexLocked
        ? t(`${k}.locked`)
        : undefined
    case 'shlagemon':
      if (!lock.isShlagedexReadable)
        return t(`${k}.locked`)
      return useShlagedexStore().shlagemons.some(m => m.id === action.ref)
        ? undefined
        : t(`${k}.gone`)
    default:
      return undefined
  }
}
