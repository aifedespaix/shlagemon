import { describe, expect, it } from 'vitest'
import { asteroidReward, autoAsteroidReward, canBeginWave, frenzyShotReward, isAutoTarget, isTaurus, RELIC_WINDOW_CLOSED_MS, RELIC_WINDOW_OPEN_MS, relicWindow, shouldHideCursor } from '~/utils/laboratoryRun'

const ready = { waveActive: false, encounterIdle: true, researchReady: true }

describe('laboratoire : seul un tir direct sur un Taurus lance un combat d\'élite', () => {
  it('lance la vague sur un Taurus quand la jauge est pleine', () => {
    expect(canBeginWave({ directType: 'relic', ...ready })).toBe(true)
  })

  it('ne lance jamais sur un autre astéroïde (donc pas non plus par chaîne volatile)', () => {
    for (const directType of ['rock', 'golden', 'volatile'] as const)
      expect(canBeginWave({ directType, ...ready })).toBe(false)
  })

  it('ne relance pas pendant une vague, un combat ou une jauge incomplète', () => {
    expect(canBeginWave({ directType: 'relic', ...ready, waveActive: true })).toBe(false)
    expect(canBeginWave({ directType: 'relic', ...ready, encounterIdle: false })).toBe(false)
    expect(canBeginWave({ directType: 'relic', ...ready, researchReady: false })).toBe(false)
  })

  it('le tireur automatique et les chaînes ne visent jamais un Taurus', () => {
    expect(isTaurus('relic')).toBe(true)
    expect(isAutoTarget('relic')).toBe(false)
    expect(isAutoTarget('rock')).toBe(true)
  })
})

describe('signal du Taurus de la vague', () => {
  it('s\'ouvre 15 s dès que la jauge est pleine puis se coupe 60 s', () => {
    expect(relicWindow(0)).toEqual({ open: true, remainingMs: RELIC_WINDOW_OPEN_MS })
    expect(relicWindow(RELIC_WINDOW_OPEN_MS - 1).open).toBe(true)
    expect(relicWindow(RELIC_WINDOW_OPEN_MS)).toEqual({ open: false, remainingMs: RELIC_WINDOW_CLOSED_MS })
    expect(relicWindow(RELIC_WINDOW_OPEN_MS + RELIC_WINDOW_CLOSED_MS).open).toBe(true)
  })
})

describe('récompenses du champ d\'astéroïdes', () => {
  it('un Taurus rapporte 5 fois sa taille, un petit doré 15 fois', () => {
    expect(asteroidReward(2, 'rock', 1)).toBe(2)
    expect(asteroidReward(2, 'relic', 1)).toBe(10)
    expect(asteroidReward(5, 'golden', 1)).toBe(75)
    expect(asteroidReward(5, 'golden', 4)).toBe(300)
  })

  it('le tireur paie à plat, un doré ×4', () => {
    expect(autoAsteroidReward('rock', 2.5)).toBe(2.5)
    expect(autoAsteroidReward('golden', 2.5)).toBe(10)
  })

  it('avec les combats désactivés, un tir sur un Taurus ne lance rien', () => {
    expect(canBeginWave({ directType: 'relic', ...ready, fightsDisabled: true })).toBe(false)
    expect(canBeginWave({ directType: 'relic', ...ready, fightsDisabled: false })).toBe(true)
  })
})

describe('curseur dans la zone de tir', () => {
  it('se cache à la souris dans la zone, pas sur un bouton ni au toucher ni pendant un dialogue', () => {
    expect(shouldHideCursor({ pointerType: 'mouse', interactive: true, overControl: false })).toBe(true)
    expect(shouldHideCursor({ pointerType: 'mouse', interactive: true, overControl: true })).toBe(false)
    expect(shouldHideCursor({ pointerType: 'touch', interactive: true, overControl: false })).toBe(false)
    expect(shouldHideCursor({ pointerType: 'mouse', interactive: false, overControl: false })).toBe(false)
  })
})

describe('frenzyShotReward', () => {
  it('halves the reward of a touch frenzy shot only', () => {
    expect(frenzyShotReward(100, { touch: true, frenzy: true })).toBe(50)
    expect(frenzyShotReward(100, { touch: true, frenzy: false })).toBe(100)
    expect(frenzyShotReward(100, { touch: false, frenzy: true })).toBe(100)
  })
})
