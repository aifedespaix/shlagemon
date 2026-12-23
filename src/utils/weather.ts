import type { TypeName } from '~/type'

export type WeatherId = 'clear' | 'heat' | 'rain' | 'fog' | 'wind' | 'snow'

/** Types favorisés par chaque temps. L'éclaircie n'avantage personne. */
export const WEATHER_TYPES: Record<WeatherId, TypeName[]> = {
  clear: [],
  heat: ['feu', 'sol'],
  rain: ['eau', 'electrique'],
  fog: ['spectre', 'poison'],
  wind: ['vol', 'dragon'],
  snow: ['glace'],
}

export const WEATHER_ICONS: Record<WeatherId, string> = {
  clear: 'i-carbon-partly-cloudy',
  heat: 'i-carbon-temperature-hot',
  rain: 'i-carbon-rain',
  fog: 'i-carbon-fog',
  wind: 'i-carbon-windy',
  snow: 'i-carbon-snow',
}

/** La nuit favorise ces types, en plus du temps qu'il fait. */
export const NIGHT_TYPES: TypeName[] = ['psy', 'darksasuke']

/** Dégâts d'une attaque dont le type est favorisé (alliés comme ennemis). */
export const WEATHER_DAMAGE_MULTIPLIER = 1.2

/** Part des rencontres sauvages tirées parmi les types favorisés de la zone. */
export const WEATHER_SPAWN_SHARE = 0.3

/** Durée d'un temps avant le suivant. */
export const WEATHER_SLOT_MS = 3 * 3_600_000

/** Heures locales : la nuit va de 20 h à 7 h. */
export const NIGHT_START_HOUR = 20
export const NIGHT_END_HOUR = 7

const IDS = Object.keys(WEATHER_TYPES) as WeatherId[]

/**
 * Temps qu'il fait : tiré d'après le créneau de 3 h, donc identique pour tous
 * les joueurs et inchangé après un rechargement.
 */
export function weatherAt(now: number = Date.now()): WeatherId {
  let h = Math.floor(now / WEATHER_SLOT_MS) >>> 0
  h = Math.imul(h ^ (h >>> 16), 0x45D9F3B) >>> 0
  h = Math.imul(h ^ (h >>> 16), 0x45D9F3B) >>> 0
  return IDS[((h ^ (h >>> 16)) >>> 0) % IDS.length]
}

/** Millisecondes avant le prochain créneau. */
export function weatherRemainingMs(now: number = Date.now()): number {
  return WEATHER_SLOT_MS - (now % WEATHER_SLOT_MS)
}

/** Fait-il nuit à l'heure locale du joueur ? */
export function isNightAt(now: number = Date.now()): boolean {
  const hour = new Date(now).getHours()
  return hour >= NIGHT_START_HOUR || hour < NIGHT_END_HOUR
}

export function boostedTypesAt(now: number = Date.now()): TypeName[] {
  const types = WEATHER_TYPES[weatherAt(now)]
  return isNightAt(now)
    ? [
        ...types,
        ...NIGHT_TYPES,
      ]
    : types
}
