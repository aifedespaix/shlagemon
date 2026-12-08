import type { DexShlagemon } from '~/type/shlagemon'
import { describe, expect, it } from 'vitest'
import { getCaptureInterest, getDuplicateOutcome } from './captureInterest'

function mon(id: string, rarity = 1, isShiny = false): DexShlagemon {
  return {
    base: { id },
    rarity,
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
    ])).toEqual({ kind: 'rarity', gain: 1 })
  })

  it('annonce l\'écart quand le doublon est plus rare', () => {
    expect(getDuplicateOutcome(mon('a', 10), [
      mon('a', 3),
    ])).toEqual({ kind: 'rarity', gain: 7 })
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
