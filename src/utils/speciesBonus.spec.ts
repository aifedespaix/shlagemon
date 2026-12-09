import type { DexShlagemon } from '~/type/shlagemon'
import { describe, expect, it } from 'vitest'
import { recordDefeatedSpecies, SPECIES_BONUS_MAX, speciesBonusMultiplier, speciesBonusRatio } from './speciesBonus'

describe('speciesBonus', () => {
  it('vaut 0 sans espèce battue', () => {
    expect(speciesBonusRatio(0, 170)).toBe(0)
  })
  it('suit la racine carrée', () => {
    expect(speciesBonusRatio(10, 170)).toBeCloseTo(0.0243, 3)
    expect(speciesBonusRatio(43, 170)).toBeCloseTo(0.0503, 3)
    expect(speciesBonusRatio(170, 170)).toBeCloseTo(SPECIES_BONUS_MAX)
  })
  it('est plafonné à +10 %', () => {
    expect(speciesBonusRatio(500, 170)).toBe(SPECIES_BONUS_MAX)
  })
  it('multiplicateur de 1 pour une sauvegarde ancienne', () => {
    expect(speciesBonusMultiplier({} as DexShlagemon)).toBe(1)
  })
  it('compte une espèce une seule fois', () => {
    const mon = {} as DexShlagemon
    expect(recordDefeatedSpecies(mon, 'a')).toBe(true)
    expect(recordDefeatedSpecies(mon, 'a')).toBe(false)
    expect(recordDefeatedSpecies(mon, 'b')).toBe(true)
    expect(mon.defeatedSpecies).toEqual(['a', 'b'])
  })
})
