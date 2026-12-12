import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { useVillageProgress } from '../src/composables/useVillageProgress'
import { useMiniGameStore } from '../src/stores/miniGame'
import { usePcGamesStore } from '../src/stores/pcGames'
import { useZoneStore } from '../src/stores/zone'
import { useZoneProgressStore } from '../src/stores/zoneProgress'

function harness() {
  let api!: ReturnType<typeof useVillageProgress>
  mount(defineComponent({
    setup() {
      api = useVillageProgress()
      return () => h('div')
    },
  }))
  return api
}

describe('village progress', () => {
  it('lists only the goals the village offers, from its wild zone and its places', () => {
    const zone = useZoneStore()
    zone.setZone('village-boule')
    const { objectives } = harness()
    expect(objectives.value.map(o => o.id)).toEqual([
      'king',
      'captures',
      'arena',
      'challenge',
      'miniGame',
      'cybercafe',
    ])
  })

  it('counts the mini-game wins of this village only', () => {
    const zone = useZoneStore()
    const mini = useMiniGameStore()
    zone.setZone('village-veaux-du-gland')
    mini.select('tictactoe')
    mini.finish('win')
    zone.setZone('village-boule')
    const { objectives } = harness()
    expect(objectives.value.find(o => o.id === 'miniGame')?.done).toBe(false)
    mini.select('tictactoe')
    mini.finish('win')
    expect(objectives.value.find(o => o.id === 'miniGame')?.done).toBe(true)
  })

  it('follows the king, the arena challenge and the cybercafé levels', () => {
    const zone = useZoneStore()
    const progress = useZoneProgressStore()
    const pc = usePcGamesStore()
    zone.setZone('village-boule')
    const { objectives, doneCount, percent } = harness()
    const before = percent.value
    progress.defeatKing('ravin-fesse-molle')
    progress.clearChallenge('village-boule', 3)
    progress.completeArena('village-boule')
    pc.winGame('lights', 1)
    pc.winGame('lights', 1)
    const byId = Object.fromEntries(objectives.value.map(o => [o.id, o]))
    expect(byId.king.done).toBe(true)
    expect(byId.challenge.done).toBe(true)
    expect(byId.arena.done).toBe(true)
    expect(byId.cybercafe.ratio).toBeCloseTo(1 / 3)
    expect(doneCount.value).toBeGreaterThanOrEqual(3)
    expect(percent.value).toBeGreaterThan(before)
  })
})
