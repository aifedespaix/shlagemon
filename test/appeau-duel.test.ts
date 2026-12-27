import { describe, expect, it } from 'vitest'
import { DECK_SIZE, duelDeck } from '../src/data/appeauDuels'
import { appeaux } from '../src/data/appeaux'

describe('duel d\'appeau', () => {
  it('prête des cartes variées, identiques d\'un essai à l\'autre', () => {
    appeaux.forEach((entry, index) => {
      const read = () => duelDeck(index, entry.max).map(m => [
        m.base.id,
        m.lvl,
        m.hp,
        m.attack,
        m.defense,
      ])
      const deck = read()
      expect(deck).toHaveLength(DECK_SIZE)
      expect(read()).toEqual(deck)
      expect(new Set(deck.map(c => c[1])).size).toBeGreaterThan(2)
      expect(new Set(deck.map(c => c.slice(1).join())).size).toBeGreaterThan(8)
    })
  })
})
