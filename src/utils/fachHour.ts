import type { DexShlagemon, TypeName } from '~/type'
import { shlagemonTypes } from '~/data/shlagemons-type'

/** Multiplicateur de Schlags purs sur un ennemi du type de la Fach'Hour. */
export const FACH_HOUR_MULTIPLIER = 2

/** Part des rencontres d'anomalie tirées parmi le type de la Fach'Hour. */
export const FACH_HOUR_SPAWN_SHARE = 0.3

/** Chance de shiny d'un sauvage du type de la Fach'Hour (1 % le reste du temps). */
export const FACH_HOUR_SHINY_CHANCE = 0.03

/** Facteur sur la chance d'ultra shiny d'un sauvage du type de la Fach'Hour. */
export const FACH_HOUR_ULTRA_FACTOR = 2

const HOUR = 3_600_000

/**
 * Type « fâché » de l'heure (la Fach'Hour) : change à chaque heure pleine et
 * tourne sur tous les types. Identique pour tous les joueurs (heure UTC).
 */
export function fachHourType(now: number = Date.now()): TypeName {
  const ids = Object.keys(shlagemonTypes) as TypeName[]
  return ids[Math.floor(now / HOUR) % ids.length]
}

/** Millisecondes avant le prochain changement de type. */
export function fachHourRemainingMs(now: number = Date.now()): number {
  return HOUR - (now % HOUR)
}

/** Le Shlagémon est-il du type fâché de l'heure ? */
export function isFachHour(mon: DexShlagemon, now: number = Date.now()): boolean {
  const type = fachHourType(now)
  return mon.base.types.some(ty => ty.id === type)
}
