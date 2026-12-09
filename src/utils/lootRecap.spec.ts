import { describe, expect, it } from 'vitest'
import { mergeGifts } from './lootRecap'

describe('mergeGifts', () => {
  it('additionne les doublons et garde la meilleure rareté', () => {
    const out = mergeGifts([
      {
        tier: 'normal',
        gifts: [
          {
            kind: 'item',
            id: 'potion',
            qty: 2,
            rarity: 0,
          },
          {
            kind: 'currency',
            currency: 'shlagidolar',
            qty: 100,
            rarity: 0,
          },
        ],
      },
      {
        tier: 'rare',
        gifts: [
          {
            kind: 'item',
            id: 'potion',
            qty: 3,
            rarity: 1,
          },
          {
            kind: 'item',
            id: 'master-shlag',
            qty: 1,
            rarity: 3,
          },
        ],
      },
    ])
    expect(out).toHaveLength(3)
    expect(out[0]).toMatchObject({ id: 'master-shlag', rarity: 3 })
    expect(out.find(g => g.kind === 'item' && g.id === 'potion')).toMatchObject({ qty: 5, rarity: 1 })
  })
})
