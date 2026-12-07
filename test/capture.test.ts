import { beforeEach, describe, expect, it, vi } from 'vitest'
import { arenas } from '../src/data/arenas'
import { balls } from '../src/data/items/shlageball'
import { carapouffe } from '../src/data/shlagemons/carapouffe'
import { zonesData } from '../src/data/zones'
import { ballMaxLevel, captureChanceFromHp, getCaptureChance, isBallTooWeak, tryCapture } from '../src/utils/capture'
import { createDexShlagemon } from '../src/utils/dexFactory'

vi.mock('../src/stores/shlagedex', async () => ({
  ...(await vi.importActual('../src/stores/shlagedex')),
}))
vi.mock('../src/stores/developer', () => ({
  useDeveloperStore: () => ({ debug: false }),
}))
vi.unmock('../src/stores/shlagedex')
vi.unmock('../src/stores/developer')

describe('capture mechanics', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('capture chance from hp is linear', () => {
    expect(captureChanceFromHp(0.5)).toBeCloseTo(44.5, 1)
  })

  it('basic ball cannot capture high level foe', () => {
    const mon = createDexShlagemon(carapouffe, false, 40)
    mon.hpCurrent = 0
    vi.spyOn(Math, 'random').mockReturnValue(0)
    expect(tryCapture(mon, balls[0])).toBe(false)
  })

  it('super ball doubles chance for low level foe', () => {
    const mon = createDexShlagemon(carapouffe, false, 20)
    mon.hp = 100
    mon.hpCurrent = 1
    mon.rarity = 1 // la rareté est tirée au hasard à la création et modifie les chances
    vi.spyOn(Math, 'random').mockReturnValue(0.3)
    expect(tryCapture(mon, balls[1])).toBe(true)
  })

  it('rarity reduces capture probability', () => {
    const mon = createDexShlagemon(carapouffe, false, 70)
    mon.hp = 100
    mon.hpCurrent = 1
    mon.rarity = 100
    vi.spyOn(Math, 'random').mockReturnValue(0.3)
    expect(tryCapture(mon, balls[2])).toBe(false)
  })

  it('higher levels reduce capture chance', () => {
    const low = createDexShlagemon(carapouffe, false, 10)
    const high = createDexShlagemon(carapouffe, false, 80)
    low.hp = high.hp = 100
    low.rarity = high.rarity = 1
    low.hpCurrent = high.hpCurrent = 50
    const chanceLow = getCaptureChance(low, balls[0])
    const chanceHigh = getCaptureChance(high, balls[0])
    expect(chanceHigh).toBeLessThan(chanceLow)
  })

  it('computes zero capture chance when ball cannot capture', () => {
    const mon = createDexShlagemon(carapouffe, false, 80)
    mon.hp = 100
    mon.hpCurrent = 1
    expect(getCaptureChance(mon, balls[0])).toBe(0)
  })

  it('stronger balls increase capture chance', () => {
    const mon = createDexShlagemon(carapouffe, false, 20)
    mon.hp = 100
    mon.hpCurrent = 70
    mon.rarity = 1
    const chanceSuper = getCaptureChance(mon, balls[1])
    const chanceHyper = getCaptureChance(mon, balls[2])
    expect(chanceSuper).toBeGreaterThan(0)
    expect(chanceHyper).toBeGreaterThan(chanceSuper)
  })

  it('hyper ball versus strong foe gives around 9% chance', () => {
    const mon = createDexShlagemon(carapouffe, false, 80)
    mon.hp = 100
    mon.hpCurrent = 62
    mon.rarity = 1
    const chance = getCaptureChance(mon, balls[2])
    expect(chance).toBeCloseTo(8.9, 1)
  })

  it('basic ball reaches every level the first badge allows', () => {
    const mon = createDexShlagemon(carapouffe, false, 39)
    mon.hp = 100
    mon.hpCurrent = 1
    expect(getCaptureChance(mon, balls[0])).toBeGreaterThan(0)
    expect(isBallTooWeak(balls[0], 39)).toBe(false)
    expect(isBallTooWeak(balls[0], 40)).toBe(true)
  })

  it('super ball reaches level 79 but not 80', () => {
    const mon = createDexShlagemon(carapouffe, false, 79)
    mon.hp = 100
    mon.hpCurrent = 1
    expect(getCaptureChance(mon, balls[1])).toBeGreaterThan(0)
    mon.lvl = 80
    expect(getCaptureChance(mon, balls[1])).toBe(0)
  })

  it('every badge cap has a ball sold no later than its arena village', () => {
    const villages = zonesData.filter(z => z.type === 'village')
    for (const arena of arenas) {
      // L'arène d'un village se combat au niveau du village + 1 (arena20 : niv. 21).
      const reachable = villages.filter(v => (v.minLevel ?? 0) < arena.level)
      const sold = reachable.flatMap(v => v.pois?.shop?.items ?? [])
      const covers = sold.some((item) => {
        if (!('catchBonus' in item) || item.currency !== 'shlagidolar')
          return false
        const max = ballMaxLevel(item)
        return max === null || max >= arena.badge.levelCap
      })
      expect(covers, `${arena.id} (cap ${arena.badge.levelCap})`).toBe(true)
    }
  })
})
