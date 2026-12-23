import { describe, expect, it } from 'vitest'
import { festivals } from '~/data/festivals'
import { activeEdition, daysLeft } from './festivalCalendar'
import { easter } from './festivalDates'

const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime()
const keyAt = (y: number, m: number, d: number) => activeEdition(festivals, at(y, m, d))?.key ?? null

describe('calendrier des fêtes', () => {
  it('calcule Pâques', () => {
    expect(easter(2027)).toEqual(new Date(2027, 2, 28))
    expect(easter(2028)).toEqual(new Date(2028, 3, 16))
  })

  it('enchaîne Noël et le Nouvel An à cheval sur deux années', () => {
    expect(keyAt(2026, 12, 1)).toBe('noel:2026')
    expect(keyAt(2026, 12, 30)).toBe('noel:2026')
    expect(keyAt(2026, 12, 31)).toBe('nouvel-an:2026')
    expect(keyAt(2027, 1, 7)).toBe('nouvel-an:2026')
    expect(keyAt(2027, 1, 8)).toBeNull()
  })

  it('donne la priorité à la fête la plus courte', () => {
    expect(keyAt(2027, 4, 1)).toBe('premier-avril:2027')
    expect(keyAt(2027, 7, 14)).toBe('quatorze-juillet:2027')
    expect(keyAt(2027, 8, 1)).toBe('ete:2027')
    expect(keyAt(2027, 2, 12)).toBe('saint-valentin:2027')
    expect(keyAt(2027, 2, 6)).toBe('nouvel-an-chinois:2027')
  })

  it('nomme l\'année lunaire', () => {
    const edition = activeEdition(festivals, at(2027, 2, 6))!
    expect(edition.festival.nameKey?.(2027)).toBe('years.goat')
    expect(edition.festival.nameKey?.(2026)).toBe('years.horse')
    expect(edition.festival.nameKey?.(2032)).toBe('years.rat')
  })

  it('compte les jours restants, aujourd\'hui compris', () => {
    const edition = activeEdition(festivals, at(2026, 12, 23))!
    expect(daysLeft(edition, at(2026, 12, 23))).toBe(8)
    expect(daysLeft(edition, at(2026, 12, 30))).toBe(1)
  })
})
