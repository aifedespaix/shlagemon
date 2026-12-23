import type { BaseShlagemon, DexShlagemon } from '~/type/shlagemon'
import type { SavageZone, VillageZone, Zone } from '~/type/zone'

/** One way to get a species the player is missing. */
export type ObtainWay
  = | { kind: 'zone', zone: SavageZone, open: boolean }
    | {
      kind: 'evolve'
      from: BaseShlagemon
      /** The player's pre-evolution, when they have it. */
      owned?: DexShlagemon
      level?: number
      itemId?: string
    }
    | { kind: 'breed', parent: DexShlagemon }
    | { kind: 'egg', type: string }

export interface ObtainContext {
  species: readonly BaseShlagemon[]
  zones: readonly Zone[]
  owned: readonly DexShlagemon[]
  canAccess: (zone: Zone) => boolean
}

function evolutionsOf(base: BaseShlagemon) {
  return base.evolutions ?? (base.evolution
    ? [base.evolution]
    : [])
}

/** Species that evolve into `id`, with how. */
function parentsOf(id: string, species: readonly BaseShlagemon[]) {
  return species.flatMap(from => evolutionsOf(from)
    .filter(e => e.base.id === id && from.id !== id)
    .map(e => ({ from, condition: e.condition })))
}

/** First form of the line: what an egg (found or bred) gives. */
export function rootOf(id: string, species: readonly BaseShlagemon[]): string {
  let current = id
  const seen = new Set<string>()
  while (!seen.has(current)) {
    seen.add(current)
    const parent = parentsOf(current, species)[0]
    if (!parent)
      break
    current = parent.from.id
  }
  return current
}

/**
 * Every way to get `target`, the handiest first: a zone already open, an owned
 * pre-evolution, breeding, an egg, then the zones still closed and the
 * pre-evolutions to fetch first. Legendaries have none: they only live in the
 * laboratory.
 */
export function obtainWays(target: BaseShlagemon, ctx: ObtainContext): ObtainWay[] {
  if (target.speciality === 'legendary')
    return []
  const zones: ObtainWay[] = ctx.zones
    .filter((z): z is SavageZone => z.type === 'sauvage' && !!z.shlagemons?.some(m => m.id === target.id))
    .map(z => ({
      kind: 'zone',
      zone: z,
      open: ctx.canAccess(z),
    }))

  const evolutions: ObtainWay[] = parentsOf(target.id, ctx.species).map(({ from, condition }) => ({
    kind: 'evolve',
    from,
    owned: ctx.owned.find(m => m.base.id === from.id),
    ...(condition.type === 'lvl'
      ? { level: condition.value }
      : { itemId: condition.value.id }),
  }))

  const eggs: ObtainWay[] = []
  const breeding: ObtainWay[] = []
  if (rootOf(target.id, ctx.species) === target.id) {
    // Breeding any owned form of the line gives an egg of its first form.
    const parent = ctx.owned.find(m => m.base.id !== target.id && rootOf(m.base.id, ctx.species) === target.id)
    if (parent)
      breeding.push({ kind: 'breed', parent })
    for (const type of target.types)
      eggs.push({ kind: 'egg', type: type.id })
  }

  const rank = (way: ObtainWay): number => {
    switch (way.kind) {
      case 'zone': return way.open ? 0 : 4
      case 'evolve': return way.owned ? 1 : 5
      case 'breed': return 2
      case 'egg': return 3
    }
  }
  return [
    ...zones,
    ...evolutions,
    ...breeding,
    ...eggs,
  ].sort((a, b) => rank(a) - rank(b))
}

/** Villages whose shop sells the item. */
export function villagesSelling(itemId: string, zones: readonly Zone[]): VillageZone[] {
  return zones.filter((z): z is VillageZone =>
    z.type === 'village' && !!z.pois.shop?.items?.some(i => i.id === itemId))
}

/** Ce qu'il reste à faire pour atteindre un lieu encore fermé. */
export type UnlockStep
  = | { kind: 'lab' }
    | { kind: 'king', zone: SavageZone }
    | { kind: 'level', level: number }

/**
 * Prochaine étape concrète vers `zone`, ou `null` si elle est ouverte : la
 * première zone sauvage accessible dont le roi tient encore.
 */
export function unlockStep(zone: Zone, ctx: {
  zones: readonly Zone[]
  canAccess: (zone: Zone) => boolean
  isKingDefeated: (id: string) => boolean
  labUnlocked: boolean
}): UnlockStep | null {
  if (ctx.canAccess(zone))
    return null
  if (zone.requiresLaboratoryUnlock && !ctx.labUnlocked)
    return { kind: 'lab' }
  if (zone.type === 'village') {
    const attached = ctx.zones.find(z => z.id === zone.attachedTo)
    if (attached && ctx.canAccess(attached))
      return { kind: 'level', level: zone.minLevel }
  }
  const frontier = ctx.zones.find((z): z is SavageZone =>
    z.type === 'sauvage' && z.maxLevel > 0 && ctx.canAccess(z) && !ctx.isKingDefeated(z.id))
  return frontier
    ? { kind: 'king', zone: frontier }
    : { kind: 'level', level: zone.minLevel }
}
