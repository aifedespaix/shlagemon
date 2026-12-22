import { describe, expect, it } from 'vitest'
import { useLaboratoryCombo, useLaboratoryWave } from '~/composables/useLaboratoryRun'
import { asteroidReward, comboMultiplier, researchGain, waveTarget } from '~/utils/laboratoryRun'

describe('laboratoire : combo', () => {
  it('monte par paliers', () => {
    expect([0, 4, 5, 9, 10, 19, 20, 99, 100].map(comboMultiplier)).toEqual([1, 1, 2, 2, 3, 3, 4, 8, 10])
  })

  it('redescend d\'un cran après un silence, perd 10 points sur un tir raté', () => {
    const c = useLaboratoryCombo()
    for (let i = 0; i < 5; i++)
      c.registerKill(1000 + i * 100)
    expect(c.multiplier.value).toBe(2)
    c.registerKill(1000 + 500 + 3000)
    expect(c.combo.value).toBe(5)
    c.registerMiss()
    expect(c.combo.value).toBe(0)
  })
})

describe('laboratoire : récompenses', () => {
  it('la relique reste la principale source de recherche', () => {
    expect(researchGain('relic', 1)).toBeGreaterThan(researchGain('rock', 1) * 4)
    expect(researchGain('relic', 3)).toBe(2)
  })

  it('l\'astéroïde doré vaut ×15 et se cumule avec le combo', () => {
    expect(asteroidReward(2, 'golden', 3)).toBe(90)
    expect(asteroidReward(2, 'rock', 3)).toBe(6)
  })
})

describe('laboratoire : vague', () => {
  it('réussit quand l\'objectif est atteint, échoue au temps écoulé', () => {
    const w = useLaboratoryWave()
    w.start(3, 0, 10_000)
    expect(w.tick(1000)).toBeNull()
    w.addKills(3)
    expect(w.tick(2000)).toBe('success')
    w.start(5, 0, 10_000)
    expect(w.tick(10_001)).toBe('failed')
  })

  it('cible plafonnée', () => {
    expect(waveTarget(0)).toBe(12)
    expect(waveTarget(5)).toBe(27)
    expect(waveTarget(50)).toBe(30)
  })
})
