import { describe, expect, it } from 'vitest'
import { expeditionLevelGain, expeditionMissions, expeditionRarityGain, monProgress, monRarityGain, planSquad, sortExpeditions } from './laboratoryExpedition'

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

describe('équipe automatique', () => {
  const mon = (id: string, lvl: number, rarity: number, extra = {}) => ({
    id,
    lvl,
    rarity,
    isShiny: false,
    base: { types: [], speciality: 'unevolved' } as any,
    ...extra,
  })
  const caps = { maxRarity: 100, maxLevel: 100 }
  const gainOf = (m: ReturnType<typeof mon>) => {
    const g = monProgress(expeditionMissions.patrol, m as any, caps)
    return g.rarity + g.levels
  }
  const posts = expeditionMissions.patrol.posts.map(p => ({ ...p, minLevel: 1, minRarity: 1 }))

  it('complète avec des Shlagémons au max autour du seul qui progresse', () => {
    const squad = planSquad(posts, [
      mon('a', 100, 100),
      mon('b', 100, 100),
      mon('c', 40, 10),
    ], gainOf)
    expect(squad).toHaveLength(3)
    expect(squad[0]).toBe('c')
    expect([...squad].sort()).toEqual(['a', 'b', 'c'])
  })

  it('garde le seul chromatique pour le poste qui l’exige', () => {
    const two = [
      { minLevel: 1 },
      { minLevel: 1, shiny: true },
    ]
    expect(planSquad(two, [
      mon('s', 5, 10, { isShiny: true }),
      mon('n', 50, 50),
    ], gainOf)).toEqual(['n', 's'])
  })

  it('laisse le poste vide quand personne ne convient', () => {
    expect(planSquad([
      { minLevel: 1 },
      { minLevel: 90 },
    ], [
      mon('a', 5, 10),
    ], gainOf)).toEqual(['a', null])
  })

  it('compte les niveaux même à rareté maximale, sauf XP bloquée', () => {
    expect(monProgress(expeditionMissions.recon, mon('a', 40, 100) as any, caps)).toEqual({ rarity: 0, levels: 10 })
    expect(monProgress(expeditionMissions.recon, mon('a', 40, 100, { xpLocked: true }) as any, caps)).toEqual({ rarity: 0, levels: 0 })
  })
})

describe('tri des missions', () => {
  const ids = ['noyau', 'recon', 'cryo'] as const

  it('range par butin, par heure, par difficulté ou par durée', () => {
    const pur = (m: { shlagpur: number }) => m.shlagpur
    expect(sortExpeditions(ids, 'gain', pur)).toEqual(['noyau', 'cryo', 'recon'])
    expect(sortExpeditions(ids, 'rate', expeditionRarityGain)).toEqual(['recon', 'cryo', 'noyau'])
    expect(sortExpeditions(ids, 'easy', pur)).toEqual(['recon', 'cryo', 'noyau'])
    expect(sortExpeditions(ids, 'fast', pur)).toEqual(['recon', 'cryo', 'noyau'])
  })
})
