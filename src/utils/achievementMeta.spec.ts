import { describe, expect, it } from 'vitest'
import { achievementMeta, achievementReward, isAnomalyAchievement } from './achievementMeta'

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

  it('repère les succès cachés avant l\'anomalie', () => {
    expect(isAnomalyAchievement('ultra-10')).toBe(true)
    expect(isAnomalyAchievement('rarity200-1')).toBe(true)
    expect(isAnomalyAchievement('zone-plaine-kekette-ultra')).toBe(true)
    expect(isAnomalyAchievement('zone-plaine-kekette-rarity-200')).toBe(true)
    expect(isAnomalyAchievement('boss-final')).toBe(true)
    expect(isAnomalyAchievement('rarity100-10')).toBe(false)
    expect(isAnomalyAchievement('zone-plaine-kekette-rarity-100')).toBe(false)
    expect(achievementMeta('ultra-100')).toEqual({ category: 'collection', difficulty: 4 })
    expect(achievementMeta('zone-plaine-kekette-ultra')?.category).toBe('zone')
    expect(achievementReward('boss-final')).toEqual({ tier: 'legendary', count: 3 })
  })
})
