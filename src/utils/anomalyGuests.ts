import type { BaseShlagemon, Zone } from '~/type'

/**
 * Pendant l'anomalie, les espèces qu'aucune zone n'abrite (évolutions,
 * légendaires, starters) sortent elles aussi : il faut pouvoir toutes les
 * monter à 200 / 200. Les évolutions apparaissent là où vit leur forme de base,
 * les autres sont réparties entre les zones sauvages.
 */
export interface ZoneGuests {
  /** Évolutions des Shlagémons de la zone. */
  readonly evolutions: readonly BaseShlagemon[]
  /** Légendaires et starters (avec leurs évolutions) attirés dans la zone. */
  readonly rares: readonly BaseShlagemon[]
}

/** Part des rencontres d'anomalie réservée aux espèces rares de la zone. */
export const GUEST_RARE_SHARE = 0.1
/** Part réservée aux évolutions des Shlagémons de la zone. */
export const GUEST_EVOLUTION_SHARE = 0.4

/** Wem n'a pas besoin d'apparaître : sa rareté suit son niveau. */
const SELF_SUFFICIENT = new Set(['wem'])

function evolutionsOf(base: BaseShlagemon): BaseShlagemon[] {
  return (base.evolutions ?? (base.evolution
    ? [base.evolution]
    : []))
    .map(e => e.base)
    .filter(evo => evo.id !== base.id)
}

/** Toute la descendance d'un Shlagémon (évolutions d'évolutions comprises). */
function descendants(base: BaseShlagemon, seen: Set<string>): BaseShlagemon[] {
  const found: BaseShlagemon[] = []
  for (const evo of evolutionsOf(base)) {
    if (seen.has(evo.id))
      continue
    seen.add(evo.id)
    found.push(evo, ...descendants(evo, seen))
  }
  return found
}

/**
 * @param zones - Toutes les zones du jeu.
 * @param bases - Toutes les espèces du jeu.
 * @returns Les invités de chaque zone sauvage, par identifiant de zone.
 */
export function buildZoneGuests(zones: readonly Zone[], bases: readonly BaseShlagemon[]): Record<string, ZoneGuests> {
  const savage = zones.filter(z => z.type === 'sauvage' && z.shlagemons?.length)
  const natives = new Set(savage.flatMap(z => z.shlagemons!.map(b => b.id)))
  const guests: Record<string, { evolutions: BaseShlagemon[], rares: BaseShlagemon[] }> = {}
  const placed = new Set(natives)

  for (const zone of savage) {
    const evolutions = zone.shlagemons!.flatMap(b => descendants(b, placed))
    guests[zone.id] = { evolutions, rares: [] }
  }

  const rares = bases
    .filter(b => !placed.has(b.id) && !SELF_SUFFICIENT.has(b.id))
    .sort((a, b) => a.id.localeCompare(b.id))
  if (savage.length && rares.length) {
    // Au moins une espèce rare par zone, et chacune au moins quelque part.
    for (let i = 0; i < Math.max(savage.length, rares.length); i++)
      guests[savage[i % savage.length].id].rares.push(rares[i % rares.length])
  }
  return guests
}

/**
 * Tire les espèces possibles d'une rencontre d'anomalie : rares, évolutions ou
 * habitants habituels de la zone.
 *
 * @returns Le groupe d'invités visé, ou `null` pour une rencontre ordinaire.
 */
export function rollGuestPool(guests: ZoneGuests | undefined, rng: () => number = Math.random): readonly BaseShlagemon[] | null {
  if (!guests)
    return null
  const roll = rng()
  if (roll < GUEST_RARE_SHARE)
    return guests.rares.length ? guests.rares : null
  if (roll < GUEST_RARE_SHARE + GUEST_EVOLUTION_SHARE)
    return guests.evolutions.length ? guests.evolutions : null
  return null
}
