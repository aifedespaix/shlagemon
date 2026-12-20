import { describe, expect, it } from 'vitest'
import { eggTakeOrder } from './slipEggs'

describe('eggTakeOrder', () => {
  it('prend les plus nombreux d\'abord et les œufs psy en dernier', () => {
    expect(eggTakeOrder({
      'oeuf-feu': 2,
      'oeuf-psy': 9,
      'oeuf-eau': 5,
      'oeuf-herbe': 0,
    })).toEqual(['oeuf-eau', 'oeuf-feu', 'oeuf-psy'])
  })
})
