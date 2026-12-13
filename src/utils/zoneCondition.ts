import type { SavageZone, Zone } from '~/type/zone'

/** Why a zone is closed, as the map explains it. */
export type ZoneCondition
  = | { kind: 'king', zone: Zone }
    | { kind: 'level', level: number }
    | { kind: 'zone', zone: Zone }
    | { kind: 'laboratory' }

export interface ZoneConditionContext {
  /** Every zone of the world, in order. */
  zones: Zone[]
  canAccess: (zone: Zone) => boolean
  highestLevel: number
  laboratoryUnlocked: boolean
  isKingDefeated: (id: string) => boolean
}

/**
 * First thing missing to open a zone, or `null` when it is open. Mirrors
 * `useZoneAccess().canAccess`: a wild zone opens with the king of the previous
 * one, a village with its level and its wild zone, the laboratory on its own.
 */
export function zoneCondition(zone: Zone, ctx: ZoneConditionContext): ZoneCondition | null {
  if (ctx.canAccess(zone))
    return null
  if (zone.requiresLaboratoryUnlock && !ctx.laboratoryUnlocked)
    return { kind: 'laboratory' }
  if (zone.type === 'village') {
    const attached = ctx.zones.find(z => z.id === zone.attachedTo)
    if (attached && !ctx.canAccess(attached))
      return { kind: 'zone', zone: attached }
    if (zone.minLevel > ctx.highestLevel)
      return { kind: 'level', level: zone.minLevel }
    return attached
      ? { kind: 'zone', zone: attached }
      : null
  }
  const xp = ctx.zones.filter((z): z is SavageZone => z.type === 'sauvage' && z.maxLevel > 0)
  const idx = xp.findIndex(z => z.id === zone.id)
  const prev = idx > 0
    ? xp[idx - 1]
    : undefined
  if (prev && !ctx.isKingDefeated(prev.id))
    return { kind: 'king', zone: prev }
  return null
}
