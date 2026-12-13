import type { LootTier } from '~/type/lootbox'
import { describe, expect, it } from 'vitest'
import { lootTiers } from '~/data/lootbox/tiers'
import { freshLootContext } from './lootEconomy'
import { buildLootPool } from './lootPools'
import { rollBox } from './lootRoll'

/** Générateur déterministe (mulberry32). */
function seeded(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const noPity = { epic: 0, legendary: 0 }

describe('rollBox', () => {
  it('est déterministe pour un même générateur', () => {
    expect(rollBox(lootTiers.rare, seeded(1), noPity)).toEqual(rollBox(lootTiers.rare, seeded(1), noPity))
  })

  it('tire le bon nombre de cadeaux, triés par rareté, quantités dans les bornes', () => {
    const rng = seeded(7)
    for (const tier of Object.values(lootTiers)) {
      for (let i = 0; i < 200; i++) {
        const { gifts } = rollBox(tier, rng, noPity)
        expect(gifts).toHaveLength(tier.gifts)
        expect(gifts.map(g => g.rarity)).toEqual([
          ...gifts.map(g => g.rarity),
        ].sort())
        for (const g of gifts)
          expect(g.qty).toBeGreaterThan(0)
      }
    }
  })

  it('respecte les poids : une boîte normale ne donne jamais de légendaire', () => {
    const rng = seeded(3)
    for (let i = 0; i < 500; i++)
      expect(rollBox(lootTiers.normal, rng, noPity).gifts.every(g => g.rarity < 3)).toBe(true)
  })

  it('le premier cadeau tiré est un objet, jamais seulement de l\'argent', () => {
    const rng = seeded(11)
    for (let i = 0; i < 500; i++)
      expect(rollBox(lootTiers.rare, rng, noPity).gifts.some(g => g.kind === 'item')).toBe(true)
  })

  it('quantités dans les bornes des contenus', () => {
    const rng = seeded(5)
    for (let i = 0; i < 300; i++) {
      for (const g of rollBox(lootTiers.legendary, rng, noPity).gifts) {
        const entry = buildLootPool(g.rarity, freshLootContext).find(e => e.kind === 'item'
          ? g.kind === 'item' && e.ids.includes(g.id)
          : g.kind === 'currency' && e.currency === g.currency)!
        expect(g.qty).toBeGreaterThanOrEqual(entry.qty[0])
        expect(g.qty).toBeLessThanOrEqual(Math.ceil(entry.qty[1] * lootTiers.legendary.qtyMul))
      }
    }
  })

  it('pitié : garantit un épique après 10 boîtes sans, puis remet à zéro', () => {
    const lowOnly: LootTier = {
      id: 'normal',
      gifts: 2,
      weights: [1, 0, 0, 0],
      minBest: 0,
      qtyMul: 1,
    }
    const rolled = rollBox(lowOnly, seeded(2), { epic: 10, legendary: 0 })
    expect(Math.max(...rolled.gifts.map(g => g.rarity))).toBeGreaterThanOrEqual(2)
    expect(rolled.pity.epic).toBe(0)
  })

  it('pitié : garantit un légendaire après 40 boîtes sans', () => {
    const lowOnly: LootTier = {
      id: 'normal',
      gifts: 2,
      weights: [1, 0, 0, 0],
      minBest: 0,
      qtyMul: 1,
    }
    const rolled = rollBox(lowOnly, seeded(2), { epic: 0, legendary: 40 })
    expect(rolled.gifts.some(g => g.rarity === 3)).toBe(true)
    expect(rolled.pity).toEqual({ epic: 0, legendary: 0 })
  })

  it('les compteurs montent quand la rareté ne tombe pas', () => {
    const lowOnly: LootTier = {
      id: 'normal',
      gifts: 2,
      weights: [1, 0, 0, 0],
      minBest: 0,
      qtyMul: 1,
    }
    expect(rollBox(lowOnly, seeded(2), { epic: 3, legendary: 4 }).pity).toEqual({ epic: 4, legendary: 5 })
  })
})
