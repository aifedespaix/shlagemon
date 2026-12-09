import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { allShlagemons } from '../src/data/shlagemons'
import { useArenaStore } from '../src/stores/arena'
import { useShlagedexStore } from '../src/stores/shlagedex'

describe('arena : combattant à jour', () => {
  function setup() {
    setActivePinia(createPinia())
    const dex = useShlagedexStore()
    const arena = useArenaStore()
    const [a, b] = allShlagemons.filter(m => m.evolution)
    const first = dex.createShlagemon(a)
    const second = dex.createShlagemon(b)
    return { dex, arena, first, second }
  }

  it('relit la nouvelle forme d\'un Shlagémon évolué avant son duel', () => {
    const { arena, first, second } = setup()
    arena.start([
      arena.buildFighter(first),
      arena.buildFighter(second),
    ], [])
    const evolved = second.base.evolution!.base
    second.base = evolved
    second.lvl += 5
    arena.refreshFighter(1)
    expect(arena.team[1].base.id).toBe(evolved.id)
    expect(arena.team[1].lvl).toBe(second.lvl)
    expect(arena.team[1].hpCurrent).toBe(arena.team[1].hp)
  })

  it('suit le doublon quand l\'évolution fusionne', () => {
    const { arena, first, second } = setup()
    arena.selections = [first.id, second.id]
    arena.start([
      arena.buildFighter(first),
      arena.buildFighter(second),
    ], [])
    arena.remapMon(second.id, 'survivor')
    expect(arena.selections).toEqual([first.id, 'survivor'])
    expect(arena.team[1].id).toBe('survivor')
  })
})
