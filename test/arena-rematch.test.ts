import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { useArenaStore } from '../src/stores/arena'

describe('arena rematch', () => {
  it('garde l\'équipe choisie après un échec', () => {
    setActivePinia(createPinia())
    const arena = useArenaStore()
    arena.selections = ['a', 'b', 'c']
    arena.start([], [])
    arena.recordDuel(false)
    arena.finish(false)
    expect(arena.result).toBe('lose')

    arena.rematch()
    expect(arena.result).toBe('none')
    expect(arena.duelResults).toEqual([])
    expect(arena.inBattle).toBe(false)
    expect(arena.selections).toEqual(['a', 'b', 'c'])
  })
})
