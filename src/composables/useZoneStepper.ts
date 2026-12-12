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
  const accessibility = useAccessibilityStore()
  const reducedMotion = useReducedMotion()
  const { accessibleZones } = useZoneAccess(toRef(dex, 'highestLevel'))

  const index = computed(() => accessibleZones.value.findIndex(z => z.id === zone.currentId))
  const prev = computed<Zone | null>(() => index.value > 0
    ? accessibleZones.value[index.value - 1]
    : null)
  const next = computed<Zone | null>(() => index.value >= 0 && index.value < accessibleZones.value.length - 1
    ? accessibleZones.value[index.value + 1]
    : null)
  /** Moves are refused during an arena fight and for a short while after entering a wild zone. */
  const busy = computed(() => arena.inBattle || zone.wildCooldownRemaining > 0)

  function go(target: Zone | null): void {
    if (!target || busy.value)
      return
    const from = zone.currentId
    zone.setZone(target.id)
    // The trip card is purely visual: skipped when the player turned it off or
    // asked for reduced motion.
    if (accessibility.zoneTravelAnimation && !reducedMotion.value && zone.currentId !== from)
      travel.start(from, target.id)
  }

  return {
    prev,
    next,
    busy,
    goPrev: () => go(prev.value),
    goNext: () => go(next.value),
  }
}
