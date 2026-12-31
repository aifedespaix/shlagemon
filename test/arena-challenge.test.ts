import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { arena20, arena80 } from '../src/data/arenas'
import { useAnomalyStore } from '../src/stores/anomaly'
import { useArenaStore } from '../src/stores/arena'
import { usePlayerStore } from '../src/stores/player'
import { challengeProfile, challengeTiers } from '../src/utils/arenaChallenge'
import { cloneDexShlagemon } from '../src/utils/clone'

describe('arena challenge tiers', () => {
  it('monte jusqu\'au même maximum dans toutes les arènes', () => {
    for (const arena of [arena20, arena80]) {
      expect(challengeProfile(arena.level, 3)).toMatchObject({ level: 100, rarity: 100 })
      expect(challengeProfile(arena.level, 4)).toMatchObject({ level: 200, rarity: 200 })
      expect(challengeProfile(arena.level, 1).level).toBeGreaterThan(arena.level)
    }
  })

  it('ouvre un Défi quand le badge est déjà gagné', () => {
    setActivePinia(createPinia())
    usePlayerStore().earnBadge('arena20')
    const arena = useArenaStore()
    arena.open(arena20, 'village-boule')
    expect(arena.challenge).toBe(1)
    expect(arena.lineupDex.every(m => m.lvl === 47 && m.rarity === 50)).toBe(true)
  })

  it('met le 200/200 à la place du 100 une fois l\'anomalie ouverte', () => {
    setActivePinia(createPinia())
    usePlayerStore().earnBadge('arena20')
    useAnomalyStore().active = true
    const arena = useArenaStore()
    arena.open(arena20, 'village-boule')
    expect(arena.lineupDex.every(m => m.lvl === 200 && m.rarity === 200)).toBe(true)
    expect(challengeTiers(true)).toEqual([1, 2, 4])
  })

  it('ne vide pas les potions de l\'adversaire d\'origine', () => {
    const origin = {
      baseStats: {},
      kit: { heals: 1, healPercent: 50 },
    }
    const clone = cloneDexShlagemon(origin as never)
    clone.kit!.heals = 0
    expect(origin.kit.heals).toBe(1)
  })
})
