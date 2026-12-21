import { describe, expect, it } from 'vitest'
import { expeditionLevelGain, expeditionMissions, expeditionRarityGain, monRarityGain } from './laboratoryExpedition'

describe('récompenses des expéditions', () => {
  it('monte avec la durée, de +10 à +50, ×1,5 en anomalie', () => {
    expect(expeditionRarityGain(expeditionMissions.recon)).toBe(10)
    expect(expeditionRarityGain(expeditionMissions.marsh)).toBe(14)
    expect(expeditionRarityGain(expeditionMissions.cryo)).toBe(26)
    expect(expeditionRarityGain(expeditionMissions.shiny)).toBe(44)
    expect(expeditionRarityGain(expeditionMissions.legendary)).toBe(50)
    expect(expeditionRarityGain(expeditionMissions.patrol)).toBe(39)
    expect(expeditionRarityGain(expeditionMissions.noyau)).toBe(75)
  })

  it('donne autant de niveaux que de rareté', () => {
    expect(expeditionLevelGain(expeditionMissions.legendary)).toBe(50)
  })

  it('est rognée au plafond et exclut la rareté liée au niveau', () => {
    const m = expeditionMissions.legendary
    expect(monRarityGain(m, { rarity: 90, rarityFollowsLevel: false }, 100)).toBe(10)
    expect(monRarityGain(m, { rarity: 100, rarityFollowsLevel: false }, 100)).toBe(0)
    expect(monRarityGain(m, { rarity: 10, rarityFollowsLevel: true }, 100)).toBe(0)
  })
})
