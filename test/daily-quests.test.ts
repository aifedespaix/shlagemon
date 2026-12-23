import type { DailyContext } from '../src/utils/dailyQuests'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useQuestsStore } from '../src/stores/quests'
import { advanceDaily, dailyClaimable, dailyTemplates, drawDaily, drawReplacement } from '../src/utils/dailyQuests'

const early: DailyContext = {
  types: ['eau', 'feu'],
  zones: ['z1'],
  anomaly: false,
  arena: false,
  hatch: false,
  eggTypes: [],
  inn: false,
  villageGame: false,
  pcGame: false,
  casino: false,
  expedition: false,
}

const late: DailyContext = {
  ...early,
  anomaly: true,
  arena: true,
  hatch: true,
  eggTypes: ['feu'],
  inn: true,
  villageGame: true,
  pcGame: true,
  casino: true,
  expedition: true,
}

describe('daily quests', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('only draws what is open, three different quests with a fight', () => {
    for (let i = 0; i < 200; i++) {
      const quests = drawDaily(early)
      expect(new Set(quests.map(q => q.key)).size).toBe(3)
      expect(quests.every(q => dailyTemplates[q.key].family === 'combat')).toBe(true)
      const open = drawDaily(late)
      expect(open.some(q => dailyTemplates[q.key].family === 'combat')).toBe(true)
      expect(new Set(open.map(q => dailyTemplates[q.key].family)).size).toBe(3)
    }
  })

  it('asks for an egg type only when the egg is owned', () => {
    expect(dailyTemplates.hatch.params({ ...late, eggTypes: [] })).toEqual([undefined])
    expect(dailyTemplates.hatch.params(late)).toEqual(['feu'])
  })

  it('counts matching gestures and caps at the goal', () => {
    const quests = [
      {
        key: 'type' as const,
        param: 'eau',
        goal: 2,
        value: 0,
      },
      { key: 'purs' as const, goal: 200, value: 190 },
      {
        key: 'hatch' as const,
        param: 'feu',
        goal: 1,
        value: 0,
      },
    ]
    expect(advanceDaily(quests, {
      kind: 'win',
      zone: 'z1',
      types: ['roche', 'eau'],
    })![0].value).toBe(1)
    expect(advanceDaily(quests, { kind: 'purs', n: 50 })![1].value).toBe(200)
    expect(advanceDaily(quests, { kind: 'hatch', type: 'eau' })).toBeNull()
  })

  it('swaps a quest once a day', () => {
    const store = useQuestsStore()
    store.setDaily('2026-12-23', drawDaily(late))
    const next = drawReplacement(store.daily!.quests, late)!
    expect(store.daily!.quests.map(q => q.key)).not.toContain(next.key)
    store.rerollDaily(0, next)
    store.rerollDaily(1, { key: 'rest', goal: 1, value: 0 })
    expect(store.daily!.quests[0]).toEqual(next)
    expect(store.daily!.quests[1]).not.toEqual({ key: 'rest', goal: 1, value: 0 })
  })

  it('pays each quest once, then the bonus', () => {
    const store = useQuestsStore()
    store.setDaily('2026-12-23', drawDaily(early).map(q => ({ ...q, value: q.goal })))
    expect(dailyClaimable(store.daily)).toEqual([
      'daily:0',
      'daily:1',
      'daily:2',
      'daily:all',
    ])
    store.markClaimed(dailyClaimable(store.daily))
    expect(dailyClaimable(store.daily)).toEqual([])
    expect(store.claimed).toEqual({})
  })
})
