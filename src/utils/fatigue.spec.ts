import { describe, expect, it } from 'vitest'
import { addFatigue, EXHAUSTION_MS, fatigueForWin, fatigueOf, isExhausted, multiExpBlock, pickRelief, startRest, stopRest } from './fatigue'

const MIN = 60_000

describe('fatigue', () => {
  it('deux dresseurs d\'affilée montent à 80-85 %, le troisième épuise', () => {
    for (let size = 2; size <= 6; size++) {
      const m: any = {}
      const fight = (start: number) => {
        for (let k = 0; k < size; k++)
          addFatigue(m, fatigueForWin(size), start + k * 5_000)
      }
      fight(0)
      fight(30_000)
      expect(fatigueOf(m, 60_000)).toBeGreaterThanOrEqual(80)
      expect(fatigueOf(m, 60_000)).toBeLessThanOrEqual(85)
      fight(60_000)
      expect(m.exhaustedUntil).toBeTruthy()
    }
  })

  it('les sauvages fatiguent peu : on peut farmer', () => {
    expect(fatigueForWin()).toBe(0.15)
  })

  it('récupère 1 % par minute', () => {
    const m = { fatigue: 50, fatigueAt: 0 }
    expect(fatigueOf(m, 10 * MIN)).toBeCloseTo(40)
    expect(fatigueOf(m, 100 * MIN)).toBe(0)
  })

  it('épuise au maximum pendant 24 h puis repart de zéro', () => {
    const m: any = { fatigue: 99.9, fatigueAt: 0 }
    expect(addFatigue(m, 1, 0)).toBe(true)
    expect(isExhausted(m, EXHAUSTION_MS - 1)).toBe(true)
    expect(fatigueOf(m, EXHAUSTION_MS - 1)).toBe(100)
    expect(fatigueOf(m, EXHAUSTION_MS)).toBe(0)
    expect(addFatigue(m, 1, 5)).toBe(false)
  })

  it('l\'auberge ramène 24 h à 24 min', () => {
    const m: any = { fatigue: 99.9, fatigueAt: 0 }
    addFatigue(m, 1, 0)
    startRest(m, 0)
    expect(isExhausted(m, 24 * MIN - 1)).toBe(true)
    expect(isExhausted(m, 24 * MIN + 1)).toBe(false)
  })

  it('sortir de l\'auberge remet l\'épuisement à vitesse normale', () => {
    const m: any = { fatigue: 99.9, fatigueAt: 0 }
    addFatigue(m, 1, 0)
    startRest(m, 0)
    stopRest(m, 12 * MIN)
    expect(m.exhaustedUntil).toBeCloseTo(12 * MIN + 12 * 60 * MIN, -2)
  })

  it('une fatigue partielle se repose plus vite à l\'auberge', () => {
    const m: any = { fatigue: 50, fatigueAt: 0, resting: true }
    expect(fatigueOf(m, 12 * MIN)).toBeCloseTo(0, 5)
  })

  it('bloque le multi-EXP : épuisé ou 30 niveaux sous le principal', () => {
    expect(multiExpBlock({ lvl: 70 }, 100, 0)).toBeNull()
    expect(multiExpBlock({ lvl: 69 }, 100, 0)).toBe('tooLow')
    expect(multiExpBlock({ lvl: 100, exhaustedUntil: 10 }, 100, 0)).toBe('exhausted')
  })
})

describe('remplaçant d\'un principal épuisé', () => {
  const pick = (values: number[], attack = 100) => pickRelief(values, attack, v => v)

  it('prend l\'attaque la plus proche, pas la plus haute', () => {
    expect(pick([10, 95, 112, 900])).toBe(95)
  })

  it('sans proche, prend celui juste au-dessus', () => {
    expect(pick([70, 300, 180])).toBe(180)
  })

  it('sans rien au-dessus, prend le plus fort en dessous', () => {
    expect(pick([10, 40, 25])).toBe(40)
    expect(pick([])).toBeUndefined()
  })
})
