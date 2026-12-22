import { describe, expect, it } from 'vitest'
import { AUTO_MAX_LEVEL, AUTO_MAX_TOTAL, autoChainMax, autoCost, autoInterval, autoPrecision, chainAfterManualMiss, chainMultiplier, emptyLevels, expectedPerMinute, hasMilestone, investedAt, nextChain, passiveGain, rollDensity, rollShot, SURCHARGE_BOOSTED_COOLDOWN_MS, SURCHARGE_COOLDOWN_MS, SURCHARGE_UNLOCK_INVESTED, surchargeCooldownMs, totalLevels } from '~/utils/autoShooter'

const maxed = {
  cadence: 10,
  precision: 10,
  density: 10,
  chain: 10,
  crit: 10,
}

describe('autoShooter', () => {
  it('part lentement et imprécis, finit rapide et précis', () => {
    expect(autoInterval(0)).toBe(60)
    expect(Math.round(autoInterval(10))).toBe(10)
    expect(autoPrecision(0)).toBe(0.5)
    expect(autoPrecision(10)).toBe(1)
  })

  it('vise environ 1 900 SP/min (12 Masters/min avec les dorés) au maximum et quelques SP au départ', () => {
    expect(expectedPerMinute(emptyLevels())).toBeLessThan(5)
    expect(expectedPerMinute(maxed)).toBeGreaterThan(1800)
    expect(expectedPerMinute(maxed)).toBeLessThan(1950)
  })

  it('coûte 594 000 SP environ en tout', () => {
    expect(investedAt(maxed)).toBeGreaterThan(550_000)
    expect(investedAt(maxed)).toBeLessThan(650_000)
    expect(autoCost('cadence', AUTO_MAX_LEVEL)).toBeNull()
    expect(autoCost('precision', 0)).toBe(60)
  })

  it('un raté du tireur n\'abîme jamais la chaîne, un raté manuel la divise par deux', () => {
    const lv = {
      ...emptyLevels(),
      chain: 10,
    }
    expect(nextChain(2, false, lv)).toBe(2)
    expect(nextChain(0, false, lv)).toBe(0)
    expect(chainAfterManualMiss(2)).toBe(1)
    expect(nextChain(autoChainMax(10), true, lv)).toBe(autoChainMax(10))
    expect(nextChain(0, true, lv)).toBe(0.5)
    expect(chainMultiplier(100, lv)).toBeCloseTo(1 + autoChainMax(10))
  })

  it('tire selon la précision et arrondit la densité par tirage', () => {
    expect(rollShot(emptyLevels(), 0.49, 0).hit).toBe(true)
    expect(rollShot(emptyLevels(), 0.51, 0).hit).toBe(false)
    expect(rollShot(maxed, 0.99, 0.1).crit).toBe(true)
    expect(rollDensity(0, 0.9)).toBe(2)
    expect(rollDensity(1, 0.1)).toBe(3)
    expect(rollDensity(1, 0.9)).toBe(2)
  })

  it('débloque la surcharge avant la moitié de l\'arbre', () => {
    expect(investedAt(emptyLevels())).toBeLessThan(SURCHARGE_UNLOCK_INVESTED)
    expect(investedAt({
      cadence: 6,
      precision: 6,
      density: 6,
      chain: 5,
      crit: 5,
    })).toBeGreaterThan(SURCHARGE_UNLOCK_INVESTED)
  })

  it('verse un gain passif seulement une fois tout maxé', () => {
    expect(passiveGain({ ...maxed, crit: 9 })).toBe(0)
    expect(passiveGain(maxed)).toBeGreaterThan(140)
    expect(passiveGain(maxed)).toBeLessThan(170)
  })

  it('débloque un bonus tous les dix niveaux, le dernier quand tout est acheté', () => {
    const at = (cadence: number, precision: number, density = 0, chain = 0) => ({
      ...emptyLevels(),
      cadence,
      precision,
      density,
      chain,
    })
    expect(totalLevels(maxed)).toBe(AUTO_MAX_TOTAL)
    expect(hasMilestone(at(9, 0), 'lasers')).toBe(false)
    expect(hasMilestone(at(5, 5), 'lasers')).toBe(true)
    expect(hasMilestone(at(10, 10), 'surcharge')).toBe(true)
    expect(surchargeCooldownMs(at(10, 10, 9))).toBe(SURCHARGE_COOLDOWN_MS)
    expect(surchargeCooldownMs(at(10, 10, 10))).toBe(SURCHARGE_BOOSTED_COOLDOWN_MS)
    expect(hasMilestone({ ...maxed, crit: 9 }, 'passive')).toBe(false)
    expect(hasMilestone(maxed, 'passive')).toBe(true)
  })
})
