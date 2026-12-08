import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { useArenaStore } from '../src/stores/arena'

describe('arena duel results', () => {
  it('enregistre chaque duel, repart de zéro au départ et au reset', () => {
    setActivePinia(createPinia())
    const arena = useArenaStore()

    arena.start([], [])
    arena.recordDuel(true)
    arena.recordDuel(false)
    expect(arena.duelResults).toEqual(['win', 'lose'])

    arena.start([], [])
    expect(arena.duelResults).toEqual([])

    arena.recordDuel(true)
    arena.reset()
    expect(arena.duelResults).toEqual([])
  })

  it('démarre à la vitesse normale', () => {
    setActivePinia(createPinia())
    expect(useArenaStore().speed).toBe(1)
  })
})
