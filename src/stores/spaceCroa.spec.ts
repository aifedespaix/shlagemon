import type { BaseShlagemon } from '~/type/shlagemon'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAnomalyStore } from '~/stores/anomaly'
import { createDexShlagemon } from '~/utils/dexFactory'
import { useShlagedexStore } from './shlagedex'
import { useSpaceCroaStore } from './spaceCroa'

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

const base = {
  id: 'croa-x',
  name: 'x',
  description: 'x',
  types: [],
  speciality: 'evolution0',
} as unknown as BaseShlagemon

describe('croa de l\'espace : seuil de finition', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useAnomalyStore().activate()
  })

  it('prend un doublon peu rare d\'une espèce déjà haute, malgré la rareté minimale', () => {
    const dex = useShlagedexStore()
    const croa = useSpaceCroaStore()
    dex.captureEnemy(createDexShlagemon(base, false, 50, 195, 195))
    croa.minRarity = 150
    expect(croa.accepts(createDexShlagemon(base, false, 50, 10, 10))).toBe(true)
  })

  it('applique la rareté minimale sous le seuil', () => {
    const dex = useShlagedexStore()
    const croa = useSpaceCroaStore()
    dex.captureEnemy(createDexShlagemon(base, false, 50, 150, 150))
    croa.minRarity = 150
    expect(croa.accepts(createDexShlagemon(base, false, 50, 10, 10))).toBe(false)
  })

  it('s\'arrête à la rareté max et peut être désactivée', () => {
    const dex = useShlagedexStore()
    const croa = useSpaceCroaStore()
    const mine = dex.captureEnemy(createDexShlagemon(base, false, 50, 195, 195))
    croa.minRarity = 150
    croa.finishEnabled = false
    expect(croa.accepts(createDexShlagemon(base, false, 50, 10, 10))).toBe(false)
    croa.finishEnabled = true
    mine.rarity = 200
    expect(croa.accepts(createDexShlagemon(base, false, 50, 10, 10))).toBe(false)
  })

  it('ignore la finition pour une espèce que je n\'ai pas, et garde « seulement les shiny »', () => {
    const dex = useShlagedexStore()
    const croa = useSpaceCroaStore()
    croa.minRarity = 150
    expect(croa.accepts(createDexShlagemon(base, false, 50, 10, 10))).toBe(false)
    dex.captureEnemy(createDexShlagemon(base, false, 50, 195, 195))
    croa.shinyOnly = true
    expect(croa.accepts(createDexShlagemon(base, false, 50, 10, 10))).toBe(false)
  })

  it('compte les captures et niveaux perdus au plus', () => {
    const croa = useSpaceCroaStore()
    // Anomalie : 0,2 niveau perdu par point de rareté.
    expect(croa.finishCost(190)).toEqual({ captures: 10, levelLoss: 2 })
    expect(croa.finishCost(199)).toEqual({ captures: 1, levelLoss: 0 })
    expect(croa.finishCost(200)).toEqual({ captures: 0, levelLoss: 0 })
  })

  it('compte les espèces en finition', () => {
    const dex = useShlagedexStore()
    const croa = useSpaceCroaStore()
    dex.captureEnemy(createDexShlagemon(base, false, 50, 195, 195))
    expect(croa.finishingCount).toBe(1)
    croa.finishThreshold = 199
    expect(croa.finishingCount).toBe(0)
  })

  it('un doublon moins rare capturé rapporte +1 sans perte de niveau', () => {
    const dex = useShlagedexStore()
    const mine = dex.captureEnemy(createDexShlagemon(base, false, 120, 195, 195))
    dex.captureEnemy(createDexShlagemon(base, false, 30, 10, 10))
    expect(mine.rarity).toBe(196)
    expect(mine.lvl).toBe(120)
  })

  describe('« seulement ce qui améliore ma collection »', () => {
    function setup(myRarity: number, myShiny = false) {
      const dex = useShlagedexStore()
      const croa = useSpaceCroaStore()
      const mine = dex.captureEnemy(createDexShlagemon(base, myShiny, 50, myRarity, myRarity))
      croa.upgradeOnly = true
      return { dex, croa, mine }
    }

    it('retient un shiny quand le mien n\'est pas shiny, même moins rare', () => {
      const { croa, mine } = setup(80)
      expect(mine.isShiny).toBe(false)
      expect(croa.accepts(createDexShlagemon(base, true, 50, 10, 10))).toBe(true)
    })

    it('retient un shiny manquant même sous la rareté minimale', () => {
      const { croa } = setup(80)
      croa.minRarity = 150
      expect(croa.accepts(createDexShlagemon(base, true, 50, 10, 10))).toBe(true)
      croa.upgradeOnly = false
      expect(croa.accepts(createDexShlagemon(base, true, 50, 10, 10))).toBe(false)
    })

    it('ne compte pas le shiny comme manquant si j\'ai déjà l\'ultra, affichage désactivé', () => {
      const { croa, mine } = setup(80)
      mine.ultraUnlocked = true
      expect(croa.accepts(createDexShlagemon(base, true, 50, 10, 10))).toBe(false)
    })

    it('refuse un shiny moins rare quand le mien est déjà shiny', () => {
      const { croa } = setup(80, true)
      expect(croa.accepts(createDexShlagemon(base, true, 50, 10, 10))).toBe(false)
    })

    it('refuse un non shiny moins rare ou égal, retient un non shiny plus rare', () => {
      const { croa } = setup(80)
      expect(croa.accepts(createDexShlagemon(base, false, 50, 80, 80))).toBe(false)
      expect(croa.accepts(createDexShlagemon(base, false, 50, 81, 81))).toBe(true)
    })

    it('retient une espèce absente', () => {
      const croa = useSpaceCroaStore()
      croa.upgradeOnly = true
      expect(croa.accepts(createDexShlagemon(base, false, 50, 1, 1))).toBe(true)
    })

    it('retient un ultra shiny si le mien n\'est pas débloqué, pas sinon avec « pas de doublon »', () => {
      const { croa, mine } = setup(80)
      const ultra = createDexShlagemon(base, true, 50, 10, 10)
      ultra.isUltra = true
      expect(croa.accepts(ultra)).toBe(true)
      croa.skipOwnedShiny = true
      mine.ultraUnlocked = true
      expect(croa.accepts(ultra)).toBe(false)
    })

    it('un shiny plus rare que mon shiny est retenu, avec la rareté minimale respectée', () => {
      const { croa } = setup(80, true)
      expect(croa.accepts(createDexShlagemon(base, true, 50, 90, 90))).toBe(true)
      croa.minRarity = 95
      expect(croa.accepts(createDexShlagemon(base, true, 50, 90, 90))).toBe(false)
    })
  })
})
