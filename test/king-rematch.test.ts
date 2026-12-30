import { describe, expect, it } from 'vitest'
import { allShlagemons } from '~/data/shlagemons'
import { advanceDaily } from '~/utils/dailyQuests'
import { createDexShlagemon } from '~/utils/dexFactory'
import { cloneForBattle, mirrorChampion, rematchForm } from '~/utils/trainerRoster'

describe('revanches contre les rois', () => {
  it('fait évoluer l’équipe toutes les deux revanches', () => {
    const base = allShlagemons.find(m => m.evolution)!

    expect(rematchForm(base, 1)).toBe(base)
    expect(rematchForm(base, 2).id).toBe(base.evolution!.base.id)
  })

  it('valide la quête du jour sur le bon roi seulement', () => {
    const quests = [
      {
        key: 'rematch' as const,
        param: 'plaine-kekette',
        goal: 1,
        value: 0,
      },
    ]

    expect(advanceDaily(quests, { kind: 'rematch', zone: 'bois-de-bouffon' })).toBeNull()
    expect(advanceDaily(quests, { kind: 'rematch', zone: 'plaine-kekette' })![0].value).toBe(1)
  })
})

describe('revanche copiée sur le champion', () => {
  const king = createDexShlagemon(allShlagemons[0], false, 20, 30, 30)

  it('prend le niveau et la rareté du joueur sans changer d’espèce ni de gènes', () => {
    const foe = mirrorChampion(king, { lvl: 70, rarity: 45 }, [0.99, 0])
    const twin = createDexShlagemon(allShlagemons[0], false, 70, 45, 45)

    expect(foe.lvl).toBe(70)
    expect(foe.rarity).toBe(45)
    expect(foe.base).toBe(king.base)
    expect(foe.genes).toBe(king.genes)
    expect(foe.baseStats).toEqual(twin.baseStats)
    expect(foe.hpCurrent).toBe(foe.hp)
    expect(king.lvl).toBe(20)
  })

  it('garde les mêmes potions d’un champion à l’autre et au combat', () => {
    const first = mirrorChampion(king, { lvl: 70, rarity: 45 }, [0.1, 0.5])

    expect(mirrorChampion(king, { lvl: 70, rarity: 45 }, [0.1, 0.5]).kit).toEqual(first.kit)
    expect(cloneForBattle(first).kit).toEqual(first.kit)
    expect(cloneForBattle(first).hp).toBe(first.hp)
    expect(mirrorChampion(king, { lvl: 10, rarity: 45 }, [0.1, 0.5]).kit).toBeUndefined()
  })
})
