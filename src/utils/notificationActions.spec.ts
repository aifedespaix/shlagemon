import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { arenaZoneIds } from '~/data/arenas'
import { zonesData } from '~/data/zones'
import { actionBlockedReason, nearestTravelAction, openAchievementAction, openShlagemonAction, travelAction } from '~/utils/notificationActions'

describe('notification shortcuts', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('carries the target of a sheet or an achievement', () => {
    expect(openShlagemonAction({ id: 'abc' })).toMatchObject({ kind: 'open', target: 'shlagemon', ref: 'abc' })
    expect(openAchievementAction('first')).toMatchObject({ kind: 'open', target: 'achievements', ref: 'first' })
  })

  it('finds a village with a bar', () => {
    const action = nearestTravelAction('bar')
    expect(action?.kind).toBe('travel')
  })

  it('only sends to a village whose arena can be opened', () => {
    useZoneStore().currentId = 'village-caca-boudin'
    useShlagedexStore().highestLevel = 100
    const zoneId = () => {
      const action = nearestTravelAction('arena')
      return action?.kind === 'travel'
        ? action.zoneId
        : undefined
    }
    expect(zoneId()).toBe('village-boule')
    usePlayerStore().arenaBadges = { arena20: true }
    expect(zoneId()).toBe('village-paume')
  })

  it('has an arena behind every arena marker', () => {
    const marked = zonesData.filter(z => z.type === 'village' && z.pois.arena)
    expect(marked.map(z => z.id)).toEqual([...arenaZoneIds])
  })

  it('does not block a trip to the zone the player is already in', () => {
    const here = useZoneStore().currentId
    expect(actionBlockedReason({ kind: 'travel', zoneId: here, label: '' })).toBeUndefined()
  })

  it('explains why a far village cannot be reached yet', () => {
    const last = zonesData[zonesData.length - 1]
    expect(actionBlockedReason({ kind: 'travel', zoneId: last.id, label: '' })).toBeTruthy()
  })

  it('blocks a trip during an arena fight', () => {
    const village = travelAction('bar')
    if (village?.kind !== 'travel')
      throw new Error('no bar village')
    useArenaStore().inBattle = true
    expect(actionBlockedReason(village)).toBeTruthy()
  })

  it('blocks the sheet of a Shlagémon that is gone', () => {
    expect(actionBlockedReason({
      kind: 'open',
      target: 'shlagemon',
      ref: 'nope',
      label: '',
    })).toBeTruthy()
  })

  it('never blocks the loot box manager', () => {
    expect(actionBlockedReason({ kind: 'open', target: 'lootbox', label: '' })).toBeUndefined()
  })
})
