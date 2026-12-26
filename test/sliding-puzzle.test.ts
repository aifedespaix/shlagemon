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

  it('guide vers la tuile à pousser et dit dans quel sens', () => {
    const p = useSlidingPuzzle(3)
    p.move('down')
    expect(p.hint()).toEqual({ index: 8, direction: 'up', remaining: 1 })
  })

  it('mène toujours à l\'image complète quand on suit le guide', async () => {
    for (const size of [3, 4]) {
      for (let game = 0; game < 10; game++) {
        const p = useSlidingPuzzle(size)
        await p.shuffleBoard(size === 3
          ? 50
          : 200, 0)
        let pushes = 0
        let expected = p.hint()!.remaining
        while (!p.solved.value) {
          const hint = p.hint()!
          expect(hint.remaining).toBeLessThanOrEqual(expected)
          expected = hint.remaining - 1
          expect(p.moveTile(hint.index)).toBe(true)
          expect(++pushes).toBeLessThan(300)
        }
        expect(p.hint()).toBeNull()
      }
    }
  }, 60_000)

  it('détecte la victoire après un aller-retour', () => {
    const p = useSlidingPuzzle(3)
    p.move('down')
    expect(p.solved.value).toBe(false)
    p.move('up')
    expect(p.solved.value).toBe(true)
    expect(p.moves.value).toBe(2)
  })
})
