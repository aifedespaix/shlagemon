import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { allShlagemons } from '../src/data/shlagemons'
import { useGameStore } from '../src/stores/game'
import { useResistanceStore } from '../src/stores/resistance'
import { useShlagedexStore } from '../src/stores/shlagedex'
import { createDexShlagemon } from '../src/utils/dexFactory'

function setup(lvl: number, rarity: number) {
  setActivePinia(createPinia())
  const dex = useShlagedexStore()
  const mon = createDexShlagemon(allShlagemons[0], false, lvl, rarity, rarity)
  mon.lvl = lvl
  mon.rarity = rarity
  dex.addShlagemon(mon)
  useGameStore().shlagpur = 1000
  return {
    dex,
    resistance: useResistanceStore(),
  }
}

describe('croa puis ceinture', () => {
  it('rien avant 200 de rareté', () => {
    const { resistance } = setup(200, 199)
    expect(resistance.croaUnlocked).toBe(false)
    expect(resistance.beltUnlocked).toBe(false)
    expect(resistance.buyBelt()).toBe(false)
  })

  it('200 de rareté débloque le Croa, pas la ceinture', () => {
    const { resistance } = setup(12, 200)
    expect(resistance.croaUnlocked).toBe(true)
    expect(resistance.beltUnlocked).toBe(false)
    expect(resistance.buyBelt()).toBe(false)
  })

  it('un 200/200 met la ceinture en vente', () => {
    const { resistance } = setup(200, 200)
    expect(resistance.croaUnlocked).toBe(true)
    expect(resistance.buyBelt()).toBe(true)
    expect(resistance.beltOwned).toBe(true)
  })

  it('les déblocages restent acquis si le Shlagémon perd des niveaux ou part', async () => {
    const { dex, resistance } = setup(200, 200)
    await nextTick()
    dex.shlagemons = []
    await nextTick()
    expect(resistance.croaUnlocked).toBe(true)
    expect(resistance.beltUnlocked).toBe(true)
  })

  it('une ceinture déjà achetée reste disponible sans aucun 200', () => {
    const { resistance } = setup(50, 50)
    resistance.beltBought = true
    expect(resistance.beltOwned).toBe(true)
    expect(resistance.beltUnlocked).toBe(true)
  })
})
