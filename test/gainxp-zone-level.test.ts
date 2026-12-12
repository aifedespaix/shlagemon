import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { carapouffe } from '../src/data/shlagemons/carapouffe'
import { useShlagedexStore } from '../src/stores/shlagedex'
import { applyCurrentStats, applyStats, xpForLevel } from '../src/utils/dexFactory'
import { xpPenaltyFactor } from '../src/utils/xpPenalty'

function setup(level: number) {
  setActivePinia(createPinia())
  const dex = useShlagedexStore()
  const mon = dex.createShlagemon(carapouffe)
  mon.lvl = level
  applyStats(mon)
  applyCurrentStats(mon)
  return { dex, mon }
}

describe('xpPenaltyFactor', () => {
  it('is full up to 5 levels above the opponent', () => {
    expect(xpPenaltyFactor(55, 50)).toBe(1)
    expect(xpPenaltyFactor(40, 50)).toBe(1)
    expect(xpPenaltyFactor(10)).toBe(1)
  })

  it('halves for every extra level, with a floor', () => {
    expect(xpPenaltyFactor(56, 50)).toBe(0.5)
    expect(xpPenaltyFactor(58, 50)).toBe(0.125)
    expect(xpPenaltyFactor(99, 10)).toBe(0.01)
  })
})

describe('gainXp over-level penalty', () => {
  it('gives full xp within 5 levels of the opponent', async () => {
    const { dex, mon } = setup(10)
    const amount = xpForLevel(10) - 1
    await dex.gainXp(mon, amount, undefined, undefined, 5)
    expect(mon.xp).toBe(amount)
  })

  it('halves xp one level beyond the margin', async () => {
    const { dex, mon } = setup(11)
    const amount = xpForLevel(11) - 1
    await dex.gainXp(mon, amount, undefined, undefined, 5)
    expect(mon.xp).toBe(Math.round(amount / 2))
  })

  it('never penalises a low-level receiver', async () => {
    const { dex, mon } = setup(1)
    await dex.gainXp(mon, 100, undefined, undefined, 60)
    expect(mon.xp).toBe(100)
  })
})
