import { describe, expect, it } from 'vitest'
import { cuckMoneyReward, isCuckDrunk, nextCuckCrit } from '../src/utils/cuckRing'

describe('anneau du cocu : easter egg', () => {
  it('critique un coup sur deux, en commençant par un coup normal', () => {
    const c = new WeakMap<object, number>()
    const a = {}
    expect([1, 2, 3, 4].map(() => nextCuckCrit(c, a))).toEqual([false, true, false, true])
  })
  it('compteur indépendant par Shlagémon', () => {
    const c = new WeakMap<object, number>()
    const a = {}
    const b = {}
    nextCuckCrit(c, a)
    expect(nextCuckCrit(c, b)).toBe(false)
  })
  it('bourré dès le palier 1', () => {
    expect(isCuckDrunk(0)).toBe(false)
    expect(isCuckDrunk(1)).toBe(true)
  })
  it('argent x3 seulement avec l\'anneau et sobre', () => {
    expect(cuckMoneyReward(10, true, 0)).toBe(30)
    expect(cuckMoneyReward(10, true, 2)).toBe(10)
    expect(cuckMoneyReward(10, false, 0)).toBe(10)
  })
})
