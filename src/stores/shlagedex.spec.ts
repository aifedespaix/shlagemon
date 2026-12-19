import type { Item } from '~/type/item'
import type { BaseShlagemon } from '~/type/shlagemon'
import { createPinia, setActivePinia } from 'pinia'

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useAnomalyStore } from '~/stores/anomaly'
import { createDexShlagemon } from '~/utils/dexFactory'
import { useShlagedexStore } from './shlagedex'

vi.mock('~/modules/i18n', () => ({
  i18n: {
    global: {
      t: (key: string) => key,
    },
  },
}))
vi.mock('~/modules/toast', () => ({
  toast: vi.fn(),
}))
vi.mock('~/stores/audio', () => ({
  useAudioStore: () => ({
    playSfx: vi.fn(),
  }),
}))
vi.mock('~/stores/disease', () => ({
  useDiseaseStore: () => ({ active: false }),
}))
vi.mock('~/stores/equipment', () => ({
  useEquipmentStore: () => ({
    equip: vi.fn(),
    unequip: vi.fn(),
  }),
}))
vi.mock('~/stores/evolution', () => ({
  useEvolutionStore: () => ({
    requestEvolution: vi.fn().mockResolvedValue(true),
  }),
}))
vi.mock('~/stores/wildLevel', () => ({
  useWildLevelStore: () => ({}),
}))
vi.mock('~/stores/zoneAccess', () => ({
  useZoneAccess: () => ({
    accessibleZones: ref([]),
  }),
}))
vi.mock('~/data/items', async importOriginal => ({
  ...(await importOriginal<typeof import('~/data/items')>()),
  allItems: [],
}))
vi.mock('~/data/shlagemons', () => ({ allShlagemons: [] }))

describe('shlagedex evolution merging', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('keeps shiny status and highest rarity when evolving into an existing form', async () => {
    const stone: Item = { id: 'stone', name: 'stone', description: 'stone' }
    const targetBase: BaseShlagemon = {
      id: 'target',
      name: 'target',
      description: 'target',
      types: [],
      speciality: 'unique',
    }
    const sourceBase: BaseShlagemon = {
      id: 'source',
      name: 'source',
      description: 'source',
      types: [],
      speciality: 'unique',
      evolutions: [
        {
          base: targetBase,
          condition: { type: 'item', value: stone },
        },
      ],
    }

    const store = useShlagedexStore()
    const existing = createDexShlagemon(targetBase, false, 5, 30, 30)
    existing.isShiny = false
    store.shlagemons.push(existing)

    const mon = createDexShlagemon(sourceBase, true, 5, 40, 40)
    mon.isShiny = true
    store.shlagemons.push(mon)

    await store.evolveWithItem(mon, stone)

    expect(store.shlagemons).toHaveLength(1)
    const merged = store.shlagemons[0]
    expect(merged.isShiny).toBe(true)
    expect(merged.rarity).toBe(40)
  })
})

describe('shlagedex évolution : ultra shiny conservé', () => {
  const stone: Item = { id: 'stone', name: 'stone', description: 'stone' }
  const targetBase: BaseShlagemon = {
    id: 'u-target',
    name: 'target',
    description: 'target',
    types: [],
    speciality: 'unique',
  }
  const sourceBase: BaseShlagemon = {
    id: 'u-source',
    name: 'source',
    description: 'source',
    types: [],
    speciality: 'unique',
    evolutions: [
      {
        base: targetBase,
        condition: { type: 'item', value: stone },
      },
    ],
  }

  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('garde shiny, ultra, état activé et rareté sans doublon', async () => {
    const store = useShlagedexStore()
    const mon = createDexShlagemon(sourceBase, true, 5, 200, 200)
    mon.isUltra = true
    mon.ultraUnlocked = true
    store.shlagemons.push(mon)
    await store.evolveWithItem(mon, stone)
    const evolved = store.shlagemons[0]
    expect(evolved.base.id).toBe('u-target')
    expect(evolved.isShiny).toBe(true)
    expect(evolved.ultraUnlocked).toBe(true)
    expect(evolved.isUltra).toBe(true)
    expect(evolved.rarity).toBe(200)
  })

  it('garde l\'ultra désactivé tel quel', async () => {
    const store = useShlagedexStore()
    const mon = createDexShlagemon(sourceBase, true, 5, 200, 200)
    mon.isUltra = false
    mon.ultraUnlocked = true
    store.shlagemons.push(mon)
    await store.evolveWithItem(mon, stone)
    expect(store.shlagemons[0].ultraUnlocked).toBe(true)
    expect(store.shlagemons[0].isUltra).toBe(false)
  })

  it('transmet l\'ultra à la forme déjà possédée lors d\'une fusion', async () => {
    const store = useShlagedexStore()
    const existing = createDexShlagemon(targetBase, false, 5, 30, 30)
    store.shlagemons.push(existing)
    const mon = createDexShlagemon(sourceBase, true, 5, 200, 200)
    mon.isUltra = true
    mon.ultraUnlocked = true
    store.shlagemons.push(mon)
    await store.evolveWithItem(mon, stone)
    expect(store.shlagemons).toHaveLength(1)
    const merged = store.shlagemons[0]
    expect(merged.isShiny).toBe(true)
    expect(merged.ultraUnlocked).toBe(true)
    expect(merged.isUltra).toBe(true)
  })
})

describe('shlagedex capture origin', () => {
  it('stocke la zone à la capture et la garde à l\'évolution', () => {
    setActivePinia(createPinia())
    const dex = useShlagedexStore()
    const base = {
      id: 'orig-x',
      name: 'x',
      description: 'x',
      types: [],
      speciality: 'evolution0',
    } as unknown as BaseShlagemon
    const enemy = createDexShlagemon(base, false, 5)
    const mon = dex.captureEnemy(enemy, { zoneId: 'plaine-kekette' })
    expect(mon.captureOrigin).toEqual({ zoneId: 'plaine-kekette', baseId: 'orig-x' })
    const evo = { ...base, id: 'orig-y' } as BaseShlagemon
    mon.base = evo
    expect(mon.captureOrigin?.baseId).toBe('orig-x')
  })
})

describe('shlagedex capture ultra shiny', () => {
  const base = {
    id: 'ultra-x',
    name: 'x',
    description: 'x',
    types: [],
    speciality: 'evolution0',
  } as unknown as BaseShlagemon

  it('hérite de la rareté de l\'ultra et débloque la forme', () => {
    setActivePinia(createPinia())
    useAnomalyStore().activate()
    const dex = useShlagedexStore()
    const mine = dex.captureEnemy(createDexShlagemon(base, false, 50, 100, 100))
    const ultra = createDexShlagemon(base, true, 200, 200, 200)
    ultra.isUltra = true
    const merged = dex.captureEnemy(ultra)
    expect(merged.id).toBe(mine.id)
    expect(merged.ultraUnlocked).toBe(true)
    expect(merged.rarity).toBe(200)
  })

  it('un ultra capturé sans doublon est déjà débloqué', () => {
    setActivePinia(createPinia())
    const dex = useShlagedexStore()
    const ultra = createDexShlagemon(base, true, 200, 200, 200)
    ultra.isUltra = true
    const mon = dex.captureEnemy(ultra)
    expect(mon.rarity).toBe(200)
    expect(mon.ultraUnlocked).toBe(true)
  })
})

describe('shlagedex capture d\'un doublon : niveau et rareté', () => {
  const base = {
    id: 'dup-x',
    name: 'x',
    description: 'x',
    types: [],
    speciality: 'evolution0',
  } as unknown as BaseShlagemon

  function setup(myLvl: number, myRarity: number) {
    setActivePinia(createPinia())
    useAnomalyStore().activate()
    const dex = useShlagedexStore()
    const mine = dex.captureEnemy(createDexShlagemon(base, false, myLvl, myRarity, myRarity))
    return { dex, mine }
  }

  it('pas plus rare : +1 de rareté, aucune perte de niveau', () => {
    const { dex, mine } = setup(80, 120)
    dex.captureEnemy(createDexShlagemon(base, false, 30, 100, 100))
    expect(mine.rarity).toBe(121)
    expect(mine.lvl).toBe(80)
  })

  it('plus rare et plus haut niveau : il garde le niveau du capturé', () => {
    const { dex, mine } = setup(50, 100)
    dex.captureEnemy(createDexShlagemon(base, false, 120, 140, 140))
    expect(mine.rarity).toBe(140)
    expect(mine.lvl).toBe(120)
  })

  it('plus rare mais notre niveau est plus haut : malus, plancher au niveau du capturé', () => {
    const { dex, mine } = setup(150, 100)
    dex.captureEnemy(createDexShlagemon(base, false, 140, 200, 200))
    expect(mine.rarity).toBe(200)
    expect(mine.lvl).toBeGreaterThanOrEqual(140)
    expect(mine.lvl).toBeLessThan(150)
  })
})
