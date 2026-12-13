import type { VillageZone, Zone } from '~/type/zone'

/**
 * Zone by zone travel: the previous and next open WILD zones, and the moves
 * to reach them. Villages are not steps: a village hangs off its wild zone and
 * is entered with `enterVillage` (from the zone) and left with `leaveVillage`.
 * Inside a village, the arrows lead to the wild zones around its own zone.
 * The map stays for long trips and reaches everything, labs included.
 */
export function useZoneStepper() {
  const zone = useZoneStore()
  const dex = useShlagedexStore()
  const arena = useArenaStore()
  const travel = useZoneTravelStore()
  const layout = useLayoutStore()
  const accessibility = useAccessibilityStore()
  const { accessibleZones } = useZoneAccess(toRef(dex, 'highestLevel'))

  const wildZones = computed(() => accessibleZones.value.filter(z => z.type === 'sauvage'))
  /** Wild zone the player stands in, or the one the current village hangs off. */
  const anchorId = computed(() => zone.current.type === 'village'
    ? zone.current.attachedTo
    : zone.current.id)
  const index = computed(() => wildZones.value.findIndex(z => z.id === anchorId.value))
  const prev = computed<Zone | null>(() => index.value > 0
    ? wildZones.value[index.value - 1]
    : null)
  const next = computed<Zone | null>(() => index.value >= 0 && index.value < wildZones.value.length - 1
    ? wildZones.value[index.value + 1]
    : null)
  /** Open village of the current wild zone (the laboratory is only reached from the map). */
  const village = computed<VillageZone | null>(() => {
    if (zone.current.type !== 'sauvage')
      return null
    const found = accessibleZones.value.find((z): z is VillageZone =>
      z.type === 'village' && z.attachedTo === zone.current.id && !z.requiresLaboratoryUnlock)
    return found ?? null
  })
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

  function leaveVillage(): void {
    if (zone.current.type === 'village' && zone.current.attachedTo)
      go(zone.zones.find(z => z.id === (zone.current as VillageZone).attachedTo) ?? null)
  }

  return {
    village,
    enterVillage: () => go(village.value),
    leaveVillage,
    prev,
    next,
    busy,
    goPrev: () => go(prev.value),
    goNext: () => go(next.value),
  }
}
