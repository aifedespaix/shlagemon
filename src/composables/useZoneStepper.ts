import type { Zone } from '~/type/zone'

/**
 * Zone by zone travel: the previous and next open zones in the order of the
 * world (each wild zone, then the village attached to it), and the moves to
 * reach them. The map stays for long trips.
 */
export function useZoneStepper() {
  const zone = useZoneStore()
  const dex = useShlagedexStore()
  const arena = useArenaStore()
  const travel = useZoneTravelStore()
  const layout = useLayoutStore()
  const accessibility = useAccessibilityStore()
  const { accessibleZones } = useZoneAccess(toRef(dex, 'highestLevel'))

  const index = computed(() => accessibleZones.value.findIndex(z => z.id === zone.currentId))
  const prev = computed<Zone | null>(() => index.value > 0
    ? accessibleZones.value[index.value - 1]
    : null)
  const next = computed<Zone | null>(() => index.value >= 0 && index.value < accessibleZones.value.length - 1
    ? accessibleZones.value[index.value + 1]
    : null)
  /**
   * Moves are refused during an arena fight and for a short while after entering a wild zone.
   * The wait is skipped while a trip plays: steps then chain on the same map.
   */
  const busy = computed(() => arena.inBattle || (zone.wildCooldownRemaining > 0 && !travel.active))

  function go(target: Zone | null): void {
    if (!target || busy.value)
      return
    const from = zone.currentId
    zone.setZone(target.id)
    // The zone has changed; the trip on the map only illustrates it (and holds the combat).
    // It is skipped when turned off, or when the map cannot open (dialog, fight, locked zones).
    if (accessibility.zoneTravelMode !== 'off' && zone.currentId !== from && (travel.active || layout.canOpenMap))
      travel.step(from, target.id)
  }

  return {
    prev,
    next,
    busy,
    goPrev: () => go(prev.value),
    goNext: () => go(next.value),
  }
}
