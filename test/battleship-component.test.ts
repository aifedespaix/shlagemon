import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useBattleship } from '../src/composables/useBattleship'
import { BOARD_SIZE, shipCells } from '../src/utils/battleship'

describe('useBattleship', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('cannot start before the fleet is placed, then randomize makes it ready', () => {
    const g = useBattleship(() => {})
    g.start()
    expect(g.phase.value).toBe('placing')
    g.randomize()
    expect(g.ready.value).toBe(true)
    g.start()
    expect(g.phase.value).toBe('battle')
    expect(g.enemyShips.value).toHaveLength(g.lengths.length)
  })

  it('places a ship by drop, rotates it and returns it to the dock', () => {
    const g = useBattleship(() => {})
    expect(g.placeAt(0, 0, false)).toBe(true)
    expect(g.playerShips.value[0].vertical).toBe(false)
    expect(g.rotate(0)).toBe(true)
    expect(g.playerShips.value[0].vertical).toBe(true)
    expect(g.placeAt(1, 0, true)).toBe(false)
    g.unplace(0)
    expect(g.unplacedIds.value).toContain(0)
  })

  it('wins when every enemy cell is shot', () => {
    let result: boolean | null = null
    const g = useBattleship((w) => {
      result = w
    })
    g.randomize()
    g.start()
    const targets = g.enemyShips.value.flatMap(shipCells)
    for (const idx of targets) {
      g.turn.value = 'player'
      g.fire(idx)
    }
    expect(g.phase.value).toBe('over')
    expect(g.won.value).toBe(true)
    expect(result).toBeNull() // onEnd arrive après l'animation
    expect(targets.length).toBeLessThan(BOARD_SIZE * BOARD_SIZE)
  })

  it('ignores a shot on an already targeted cell', () => {
    const g = useBattleship(() => {})
    g.randomize()
    g.start()
    g.fire(0)
    g.turn.value = 'player'
    const before = g.log.value.length
    g.fire(0)
    expect(g.log.value.length).toBe(before)
  })
})
