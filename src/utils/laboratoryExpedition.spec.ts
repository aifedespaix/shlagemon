import { describe, expect, it } from 'vitest'
import { expeditionMissions, expeditionRarityGain, monRarityGain } from './laboratoryExpedition'

describe('rareté des expéditions', () => {
  it('suit durée ÷ 6, mini +3, ×2 en anomalie', () => {
    expect(expeditionRarityGain(expeditionMissions.recon)).toBe(3)
    expect(expeditionRarityGain(expeditionMissions.marsh)).toBe(5)
    expect(expeditionRarityGain(expeditionMissions.psychic)).toBe(20)
    expect(expeditionRarityGain(expeditionMissions.legendary)).toBe(40)
    expect(expeditionRarityGain(expeditionMissions.foyer)).toBe(60)
  })

  it('est rognée au plafond et exclut la rareté liée au niveau', () => {
    const m = expeditionMissions.legendary
    expect(monRarityGain(m, { rarity: 90, rarityFollowsLevel: false }, 100)).toBe(10)
    expect(monRarityGain(m, { rarity: 100, rarityFollowsLevel: false }, 100)).toBe(0)
    expect(monRarityGain(m, { rarity: 10, rarityFollowsLevel: true }, 100)).toBe(0)
  })
})
