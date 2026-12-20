import type { Zone } from '~/type'
import { computed } from 'vue'
import { useShlagedexStore } from '~/stores/shlagedex'
import { useZoneProgressStore } from '~/stores/zoneProgress'
import { hasShiny } from '~/utils/shiny'

/**
 * Compute completion indicators for a given zone.
 * Includes capture, rarity, shiny, king, and arena status.
 *
 * @param zone - The zone to inspect.
 */
export function useZoneCompletion(zone: Zone) {
  const dex = useShlagedexStore()
  const progress = useZoneProgressStore()

  const allCaptured = computed(() => {
    const list = zone.shlagemons
    if (!list?.length)
      return false
    return list.every(base => dex.shlagemons.some(mon => mon.base.id === base.id))
  })

  const perfectZone = computed(() => {
    const list = zone.shlagemons
    if (!list?.length)
      return false
    return list.every((base) => {
      const mon = dex.shlagemons.find(m => m.base.id === base.id)
      return (mon?.rarity ?? 0) >= 100
    })
  })

  const allShiny = computed(() => {
    const list = zone.shlagemons
    if (!list?.length)
      return false
    return list.every((base) => {
      const mon = dex.shlagemons.find(m => m.base.id === base.id)
      return mon?.isShiny === true
    })
  })

  /** Number of species of the zone (the dex holds one entry per species). */
  const total = computed(() => zone.shlagemons?.length ?? 0)

  /** Species of the zone already in the dex. */
  const capturedCount = computed(() => (zone.shlagemons ?? [])
    .filter(base => dex.shlagemons.some(mon => mon.base.id === base.id))
    .length)

  /** Species of the zone owned in shiny version. */
  const shinyCount = computed(() => (zone.shlagemons ?? [])
    .filter(base => dex.shlagemons.some(mon => mon.base.id === base.id && hasShiny(mon)))
    .length)

  /** Species of the zone owned at rarity 100. */
  const maxRarityCount = computed(() => (zone.shlagemons ?? [])
    .filter(base => dex.shlagemons.some(mon => mon.base.id === base.id && mon.rarity >= 100))
    .length)

  /** Species of the zone owned in ultra shiny form (anomaly only). */
  const ultraCount = computed(() => (zone.shlagemons ?? [])
    .filter(base => dex.shlagemons.some(mon => mon.base.id === base.id && mon.ultraUnlocked === true))
    .length)

  /** Species of the zone owned at rarity 200 (anomaly only). */
  const rarity200Count = computed(() => (zone.shlagemons ?? [])
    .filter(base => dex.shlagemons.some(mon => mon.base.id === base.id && mon.rarity >= 200))
    .length)

  const hasKing = computed(() => (zone.type === 'sauvage'
    ? zone.hasKing !== false
    : !!zone.pois.king))

  const kingDefeated = computed(() => hasKing.value && progress.isKingDefeated(zone.id))

  const arenaCompleted = computed(() => progress.isArenaCompleted(zone.id))

  return {
    total,
    capturedCount,
    shinyCount,
    maxRarityCount,
    ultraCount,
    rarity200Count,
    allCaptured,
    perfectZone,
    allShiny,
    hasKing,
    kingDefeated,
    arenaCompleted,
  }
}
