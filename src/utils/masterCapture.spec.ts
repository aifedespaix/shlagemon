import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { balls, hyperShlageball, masterShlageball } from '~/data/items/shlageball'
import carapouffe from '~/data/shlagemons/carapouffe'
import { useThrowStore } from '~/stores/throwables'
import { getTotalCaptureChance, isBallTooWeak, masterTotalChance, rollCapture } from './capture'
import { createDexShlagemon } from './dexFactory'

function foe(lvl: number, rarity: number, hpRatio = 1) {
  const mon = createDexShlagemon(carapouffe, false, lvl)
  mon.rarity = rarity
  mon.hp = 1000
  mon.hpCurrent = 1000 * hpRatio
  return mon
}

describe('master Shlagéball au-dessus du niveau 150', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('la Hyper ne capture plus au-delà de 150', () => {
    expect(isBallTooWeak(hyperShlageball, 150)).toBe(false)
    expect(isBallTooWeak(hyperShlageball, 151)).toBe(true)
    expect(isBallTooWeak(balls[3], 200)).toBe(false)
  })

  it('tourne autour de 10 % à 200/200, 12,5 % à 1 PV', () => {
    expect(masterTotalChance(foe(200, 200))).toBeCloseTo(10, 5)
    expect(masterTotalChance(foe(200, 200, 0))).toBeCloseTo(12.5, 5)
  })

  it('la ceinture au maximum monte à 20 % sans dépasser le plafond', () => {
    expect(masterTotalChance(foe(200, 200, 0), 7.5)).toBeCloseTo(20, 5)
    expect(masterTotalChance(foe(151, 100, 0), 20)).toBe(25)
  })

  it('le total affiché suit la formule, et la Master reste à 100 % sous 151', () => {
    expect(getTotalCaptureChance(foe(200, 200), masterShlageball)).toBeCloseTo(10, 4)
    expect(getTotalCaptureChance(foe(120, 150), masterShlageball)).toBe(100)
  })

  it('un ultra shiny est deux fois plus dur', () => {
    const mon = foe(200, 200)
    mon.isUltra = true
    expect(masterTotalChance(mon)).toBeCloseTo(5, 5)
  })
})

describe('master sans capture assurée', () => {
  beforeEach(() => setActivePinia(createPinia()))
  afterEach(() => vi.restoreAllMocks())

  it('reste aléatoire même après beaucoup d\'échecs sur le même ennemi', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.999)
    const enemy = foe(187, 184)
    for (let i = 0; i < 30; i++)
      expect(rollCapture(enemy, masterShlageball)).toBe(false)
    expect(getTotalCaptureChance(enemy, masterShlageball)).toBeLessThan(20)
  })

  it('le filet augmente aussi la chance de la Master', () => {
    const enemy = foe(200, 200)
    useThrowStore().netted = enemy.id
    expect(getTotalCaptureChance(enemy, masterShlageball)).toBeCloseTo(12, 4)
    expect(getTotalCaptureChance(enemy, masterShlageball, false)).toBeCloseTo(10, 4)
  })
})
