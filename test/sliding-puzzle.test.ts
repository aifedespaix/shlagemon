import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useSlidingPuzzle } from '../src/composables/useSlidingPuzzle'

describe('useSlidingPuzzle', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('compte un coup par glissade et fait glisser une rangée entière', () => {
    const p = useSlidingPuzzle(3)
    // trou en bas à droite : toucher la tuile tout à gauche de la dernière rangée
    expect(p.moveTile(6)).toBe(true)
    expect(p.tiles.value.slice(6)).toEqual([8, 6, 7])
    expect(p.emptyIndex.value).toBe(6)
    expect(p.moves.value).toBe(1)
    expect(p.solved.value).toBe(false)
  })

  it('ignore une tuile non alignée avec le trou', () => {
    const p = useSlidingPuzzle(3)
    expect(p.moveTile(0)).toBe(false)
    expect(p.moves.value).toBe(0)
  })

  it('suggère une tuile adjacente au trou qui rapproche de la solution', () => {
    const p = useSlidingPuzzle(3)
    p.move('down')
    const idx = p.hint()
    expect(idx).toBe(8)
    expect(idx).not.toBe(-1)
  })

  it('détecte la victoire après un aller-retour', () => {
    const p = useSlidingPuzzle(3)
    p.move('down')
    expect(p.solved.value).toBe(false)
    p.move('up')
    expect(p.solved.value).toBe(true)
    expect(p.moves.value).toBe(2)
  })
})
