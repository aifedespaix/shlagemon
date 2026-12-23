import { describe, expect, it } from 'vitest'
import { speechTimes } from './anomalySpeech'

describe('speechTimes', () => {
  it('donne un instant croissant par caractère, dans la durée voulue', () => {
    const times = speechTimes('Bien joué. Moi…', 3)
    expect(times).toHaveLength(15)
    expect(times[0]).toBe(0)
    expect(times.every((t, i) => i === 0 || t > times[i - 1])).toBe(true)
    expect(times.at(-1)).toBeLessThan(3)
  })

  it('respire après la ponctuation', () => {
    const [a, b, , d] = speechTimes('ab.c', 2)
    expect(d - speechTimes('ab.c', 2)[2]).toBeGreaterThan((b - a) * 3)
  })

  it('accepte un texte vide', () => {
    expect(speechTimes('', 2)).toEqual([])
  })
})
