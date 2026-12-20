import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { lootFamilies } from '~/utils/lootFloor'
import { useEmmosuceStore } from './emmosuce'
import { useEtronStore } from './etron'
import { useGameStore } from './game'
import { useInventoryStore } from './inventory'

describe('émmosüce : arrivages et paliers', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useInventoryStore().reset()
    useEmmosuceStore().reset()
    useEtronStore().$patch({ shares: 0, average: 0 })
    useGameStore().shlagidolar = 0
    useGameStore().shlagpur = 0
  })

  it('refuse un arrivage fermé, même avec l\'argent', () => {
    const emm = useEmmosuceStore()
    useGameStore().shlagidolar = 1e9
    expect(emm.level).toBe(0)
    expect(emm.specials().every(s => !s.open)).toBe(true)
    expect(emm.buySpecial('pur100')).toBe(false)
    expect(useGameStore().shlagpur).toBe(0)
  })

  it('vend les Schlags purs une fois par jour, au palier 1', () => {
    const emm = useEmmosuceStore()
    emm.points = 100
    useGameStore().shlagidolar = 1e9
    const now = Date.now()
    expect(emm.buySpecial('pur100', now)).toBe(true)
    expect(useGameStore().shlagpur).toBe(100)
    expect(emm.buySpecial('pur100', now)).toBe(false)
    expect(emm.buySpecial('pur100', now + 86_400_000)).toBe(true)
  })

  it('refuse sans assez d\'argent et ne débite rien', () => {
    const emm = useEmmosuceStore()
    emm.points = 100
    useGameStore().shlagidolar = 10
    expect(emm.buySpecial('pur100')).toBe(false)
    expect(useGameStore().shlagidolar).toBe(10)
  })

  it('donne un pack d\'œufs au hasard avec les œufs psy garantis', () => {
    const emm = useEmmosuceStore()
    emm.points = 400
    useGameStore().shlagidolar = 1e9
    expect(emm.buySpecial('eggs8')).toBe(true)
    const inv = useInventoryStore().items
    const total = Object.entries(inv).filter(([id]) => id.startsWith('oeuf-')).reduce((s, [, n]) => s + (n ?? 0), 0)
    expect(total).toBe(8)
    expect(inv['oeuf-psy']).toBe(1)
  })

  it('crédite les actions au prix payé', () => {
    const emm = useEmmosuceStore()
    const etron = useEtronStore()
    emm.points = 1500
    useGameStore().shlagidolar = 1e9
    expect(emm.buySpecial('shares100')).toBe(true)
    expect(etron.shares).toBe(100)
    expect(etron.average).toBeGreaterThan(0)
    expect(etron.average).toBeLessThan(etron.price)
  })

  it('n\'étale qu\'un palier par famille de potions', () => {
    const emm = useEmmosuceStore()
    const ids = emm.shelf().map(s => s.itemId)
    for (const ladder of Object.values(lootFamilies))
      expect(new Set(ids.filter(id => ladder.includes(id))).size).toBeLessThanOrEqual(1)
  })
})
