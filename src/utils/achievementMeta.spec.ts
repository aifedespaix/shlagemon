import { describe, expect, it } from 'vitest'
import { achievementMeta, achievementReward } from './achievementMeta'

describe('achievementMeta', () => {
  it('classe les séries et les zones', () => {
    expect(achievementMeta('win-1000')).toEqual({ category: 'combat', difficulty: 3 })
    expect(achievementMeta('money-1000000')?.difficulty).toBe(4)
    expect(achievementMeta('zone-plaine-kekette-shiny')).toEqual({ category: 'zone', difficulty: 3 })
    expect(achievementMeta('zone-plaine-kekette-win-1000')?.difficulty).toBe(2)
    expect(achievementMeta('zone-bois-de-bouffon-rarity-100')?.category).toBe('zone')
    expect(achievementMeta('nimporte-quoi')).toBeNull()
  })

  it('donne 1, 2 ou 3 boîtes selon le palier', () => {
    expect(achievementReward('win-1')).toBeNull()
    expect(achievementReward('capture-10')).toEqual({ tier: 'normal', count: 1 })
    expect(achievementReward('capture-100')).toEqual({ tier: 'rare', count: 2 })
    expect(achievementReward('capture-1000')).toEqual({ tier: 'epic', count: 3 })
    expect(achievementReward('dex-full-100')).toEqual({ tier: 'legendary', count: 3 })
  })
})
