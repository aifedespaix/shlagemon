import type { DexShlagemon } from '~/type/shlagemon'
import { describe, expect, it } from 'vitest'
import { getCaptureInterest, getDuplicateOutcome } from './captureInterest'

function mon(id: string, rarity = 1, isShiny = false, lvl = 10): DexShlagemon {
  return {
    base: { id },
    rarity,
    lvl,
    isShiny,
  } as unknown as DexShlagemon
}

describe('getCaptureInterest', () => {
  it('repère une espèce absente du dex', () => {
    expect(getCaptureInterest(mon('a'), [
      mon('b'),
    ])).toBe('new')
  })

  it('priorise le shiny, même sur une espèce inconnue', () => {
    expect(getCaptureInterest(mon('a', 1, true), [])).toBe('shiny')
  })

  it('ignore un shiny déjà possédé', () => {
    expect(getCaptureInterest(mon('a', 1, true), [
      mon('a', 1, true),
    ])).toBeNull()
  })

  it('repère un doublon de rareté nettement supérieure', () => {
    expect(getCaptureInterest(mon('a', 10), [
      mon('a', 3),
    ])).toBe('rarity')
  })

  it('ignore un doublon au gain habituel de +1', () => {
    expect(getCaptureInterest(mon('a', 4), [
      mon('a', 3),
    ])).toBeNull()
  })

  it('ignore une rareté déjà au maximum', () => {
    expect(getCaptureInterest(mon('a', 100), [
      mon('a', 100),
    ])).toBeNull()
  })
})

describe('getDuplicateOutcome', () => {
  it('ne dit rien pour une espèce absente du dex', () => {
    expect(getDuplicateOutcome(mon('a', 5), [
      mon('b'),
    ])).toBeNull()
  })

  it('annonce +1 de rareté pour un doublon ordinaire', () => {
    expect(getDuplicateOutcome(mon('a', 2), [
      mon('a', 3),
    ])).toEqual({ kind: 'rarity', gain: 1, levelDelta: 0 })
  })

  it('annonce l\'écart quand le doublon est plus rare', () => {
    expect(getDuplicateOutcome(mon('a', 10), [
      mon('a', 3),
    ])).toEqual({ kind: 'rarity', gain: 7, levelDelta: 0 })
  })

  it('reprend le niveau d\'un ennemi plus rare et plus haut', () => {
    expect(getDuplicateOutcome(mon('a', 10, false, 40), [
      mon('a', 3, false, 30),
    ])).toEqual({ kind: 'rarity', gain: 7, levelDelta: 10 })
  })

  it('perd des niveaux si l\'ennemi plus rare est plus bas niveau, plancher à son niveau', () => {
    expect(getDuplicateOutcome(mon('a', 10, false, 20), [
      mon('a', 3, false, 30),
    ])).toEqual({ kind: 'rarity', gain: 7, levelDelta: -7 })
    expect(getDuplicateOutcome(mon('a', 10, false, 28), [
      mon('a', 3, false, 30),
    ])).toEqual({ kind: 'rarity', gain: 7, levelDelta: -2 })
  })

  it('divise la perte par 5 pendant l\'anomalie', () => {
    expect(getDuplicateOutcome(mon('a', 110, false, 20), [
      mon('a', 100, false, 150),
    ], 200, 0.2)).toEqual({ kind: 'rarity', gain: 10, levelDelta: -2 })
  })

  it('signale une rareté déjà maximale, sauf shiny nouveau', () => {
    expect(getDuplicateOutcome(mon('a', 5), [
      mon('a', 100),
    ])).toEqual({ kind: 'max' })
    expect(getDuplicateOutcome(mon('a', 5, true), [
      mon('a', 100),
    ])).toEqual({ kind: 'shiny' })
  })
})
