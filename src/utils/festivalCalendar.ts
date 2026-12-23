import type { Festival } from '~/type/festival'
import { addDays, day } from '~/utils/festivalDates'

export interface FestivalEdition {
  festival: Festival
  /** `id:année de début` : une nouvelle année repart de zéro. */
  key: string
  start: Date
  /** Lendemain du dernier jour, à minuit. */
  end: Date
}

/**
 * La fête du moment. Quand deux se chevauchent, la plus courte l'emporte
 * (le 1er avril dans Pâques, le 14 juillet dans l'été).
 */
export function activeEdition(festivals: readonly Festival[], at: number): FestivalEdition | null {
  const year = new Date(at).getFullYear()
  let best: FestivalEdition | null = null
  for (const festival of festivals) {
    // L'édition de l'an passé peut déborder sur janvier.
    for (const y of [year - 1, year]) {
      const edition = editionOf(festival, y)
      if (!edition || at < edition.start.getTime() || at >= edition.end.getTime())
        continue
      if (!best || edition.end.getTime() - edition.start.getTime() < best.end.getTime() - best.start.getTime())
        best = edition
    }
  }
  return best
}

export function editionOf(festival: Festival, year: number): FestivalEdition | null {
  const dates = festival.dates(year)
  if (!dates)
    return null
  return {
    festival,
    key: `${festival.id}:${year}`,
    start: dates[0],
    end: addDays(dates[1], 1),
  }
}

/** Jours restants, le jour en cours compris. */
export function daysLeft(edition: FestivalEdition, at: number): number {
  const now = new Date(at)
  const today = day(now.getFullYear(), now.getMonth() + 1, now.getDate())
  // Arrondi : un changement d'heure fait des jours de 23 ou 25 h.
  return Math.max(1, Math.round((edition.end.getTime() - today.getTime()) / 86_400_000))
}
