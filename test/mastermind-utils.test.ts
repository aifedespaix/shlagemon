import { describe, expect, it } from 'vitest'
import { firstEmpty, placeInGuess, scoreGuess } from '../src/utils/mastermind'
import { bestPairsGrid } from '../src/utils/pairsGrid'

describe('scoreGuess', () => {
  it('marque vert, jaune et gris', () => {
    expect(scoreGuess(['a', 'b', 'c', 'd', 'e', 'f'], ['a', 'c', 'b', 'x', 'y', 'z']))
      .toEqual([
        'green',
        'yellow',
        'yellow',
        'gray',
        'gray',
        'gray',
      ])
  })
  it('victoire = tout vert', () => {
    const s = ['a', 'b', 'c', 'd', 'e', 'f']
    expect(scoreGuess(s, s).every(f => f === 'green')).toBe(true)
  })
})

describe('placeInGuess', () => {
  it('place dans une case vide', () => {
    expect(placeInGuess([null, null], 1, 'a')).toEqual([null, 'a'])
  })
  it('déplace un Shlagémon déjà posé', () => {
    expect(placeInGuess(['a', null, 'b'], 1, 'a')).toEqual([null, 'a', 'b'])
  })
  it('échange deux cases quand on glisse de l\'une à l\'autre', () => {
    expect(placeInGuess(['a', 'b'], 1, 'a', 0)).toEqual(['b', 'a'])
  })
  it('firstEmpty', () => {
    expect(firstEmpty(['a', null])).toBe(1)
    expect(firstEmpty(['a', 'b'])).toBe(-1)
  })
})

describe('bestPairsGrid', () => {
  it('choisit une grille qui remplit la zone sans la dépasser', () => {
    for (const [w, h] of [
      [340, 300],
      [900, 300],
      [300, 700],
      [600, 600],
    ]) {
      const g = bestPairsGrid(w, h, 36)
      expect(g.cols * g.rows).toBe(36)
      expect(g.cols * g.cell).toBeLessThanOrEqual(w)
      expect(g.rows * g.cell).toBeLessThanOrEqual(h)
    }
  })
  it('préfère une grille large dans une zone large', () => {
    expect(bestPairsGrid(900, 300, 36).cols).toBeGreaterThan(6)
  })
})
