import { describe, expect, it } from 'vitest'
import { allShlagemons } from '~/data/shlagemons'
import { advanceDaily } from '~/utils/dailyQuests'
import { rematchForm } from '~/utils/trainerRoster'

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
