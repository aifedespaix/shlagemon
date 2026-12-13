import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { allShlagemons } from '../src/data/shlagemons'
import { useArenaStore } from '../src/stores/arena'
import { useShlagedexStore } from '../src/stores/shlagedex'

describe('arena : principal restauré', () => {
  function setup() {
    setActivePinia(createPinia())
    const dex = useShlagedexStore()
    const arena = useArenaStore()
    const a = dex.createShlagemon(allShlagemons[0])
    const b = dex.createShlagemon(allShlagemons[1])
    dex.activeShlagemon = a
    return { dex, arena, a, b }
  }

  it('rend le principal après une victoire ou une défaite', () => {
    const { dex, arena, a, b } = setup()
    arena.start([
      arena.buildFighter(b),
    ], [])
    dex.activeShlagemon = b
    arena.finish(true)
    expect(dex.activeShlagemon?.id).toBe(a.id)
    expect(arena.mainBeforeArena).toBeNull()
  })

  it('garde le principal d\'origine lors d\'un rejeu', () => {
    const { dex, arena, a, b } = setup()
    arena.start([
      arena.buildFighter(b),
    ], [])
    dex.activeShlagemon = b
    arena.finish(false)
    arena.start([
      arena.buildFighter(b),
    ], [])
    dex.activeShlagemon = b
    arena.reset()
    expect(dex.activeShlagemon?.id).toBe(a.id)
  })

  it('suit une fusion et ignore un Shlagémon disparu', () => {
    const { dex, arena, a, b } = setup()
    arena.start([
      arena.buildFighter(b),
    ], [])
    arena.remapMon(a.id, b.id)
    expect(arena.mainBeforeArena).toBe(b.id)
    dex.activeShlagemon = a
    arena.finish(true)
    expect(dex.activeShlagemon?.id).toBe(b.id)
    arena.mainBeforeArena = 'disparu'
    arena.reset()
    expect(dex.activeShlagemon?.id).toBe(b.id)
  })
})
