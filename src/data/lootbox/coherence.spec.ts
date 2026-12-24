import type { LootRarity, LootTierId } from '~/type/lootbox'
import { describe, expect, it } from 'vitest'
import { lootFamilies } from '~/utils/lootFloor'
import { currencies, treasures } from './pools'
import { kingBoxTiers, lootTiers, tierRank } from './tiers'

/** Valeur relative d'un cadeau selon sa rareté (ordre de grandeur du prix). */
const VALUE: Record<LootRarity, number> = { 0: 1, 1: 6, 2: 40, 3: 300 }
const order: LootTierId[] = ['normal', 'rare', 'epic', 'legendary']

/** Valeur espérée d'une boîte (garantie `minBest` comprise, approximation prudente). */
function expectedValue(id: LootTierId): number {
  const t = lootTiers[id]
  const total = t.weights.reduce((a, b) => a + b, 0)
  const single = t.weights.reduce((s, w, r) => s + (w / total) * VALUE[r as LootRarity] * (r <= 1
    ? t.qtyMul
    : 1), 0)
  return t.gifts * single + Math.max(0, VALUE[t.minBest] - single)
}

describe('cohérence des niveaux de boîte', () => {
  it('un objet rare n\'appartient qu\'à une seule rareté, et jamais à une famille à paliers', () => {
    const seen = new Map<string, number>()
    const laddered = new Set(Object.values(lootFamilies).flat())
    for (const r of [0, 1, 2, 3] as const) {
      for (const slot of treasures[r]) {
        for (const id of slot.ids) {
          expect(seen.has(id), `${id} est dans les raretés ${seen.get(id)} et ${r}`).toBe(false)
          expect(laddered.has(id), `${id} est un palier : il suit la progression, pas la rareté`).toBe(false)
          seen.set(id, r)
        }
      }
    }
  })

  it('les monnaies montent avec la rareté', () => {
    const top = (r: LootRarity, c: string) => Math.max(0, ...currencies[r].filter(s => s.currency === c).map(s => s.range[1]))
    expect(top(1, 'shlagidolar')).toBeGreaterThan(top(0, 'shlagidolar'))
    expect(top(2, 'shlagidolar')).toBeGreaterThan(top(1, 'shlagidolar'))
    expect(top(2, 'shlagpur')).toBeGreaterThan(top(1, 'shlagpur'))
    expect(top(3, 'shlagpur')).toBeGreaterThan(top(2, 'shlagpur'))
    expect(top(3, 'shlagidiamond')).toBeGreaterThan(top(2, 'shlagidiamond'))
  })

  it('les rois donnent plus de boîtes, et de meilleures, en avançant', () => {
    let prevCount = 0
    let prevRank = 0
    for (const level of [
      1,
      5,
      10,
      15,
      20,
      25,
      30,
      35,
      40,
      45,
      50,
      55,
      60,
      65,
      70,
      75,
      80,
      85,
      90,
      95,
    ]) {
      const boxes = kingBoxTiers(level)
      const best = Math.max(...boxes.map(tierRank))
      expect(boxes.length).toBeGreaterThanOrEqual(1)
      expect(boxes.length).toBeLessThanOrEqual(3)
      expect(best).toBeGreaterThanOrEqual(prevRank)
      if (best === prevRank)
        expect(boxes.length).toBeGreaterThanOrEqual(prevCount)
      prevRank = best
      prevCount = boxes.length
    }
  })

  it('la valeur espérée croît d\'au moins 1,5× d\'un niveau au suivant', () => {
    for (let i = 1; i < order.length; i++) {
      const prev = expectedValue(order[i - 1])
      const cur = expectedValue(order[i])
      expect(cur, `${order[i]} (${cur}) vs ${order[i - 1]} (${prev})`).toBeGreaterThanOrEqual(prev * 1.5)
    }
  })

  it('cadeaux, garanties et quantités ne baissent jamais', () => {
    for (let i = 1; i < order.length; i++) {
      expect(lootTiers[order[i]].gifts).toBeGreaterThanOrEqual(lootTiers[order[i - 1]].gifts)
      expect(lootTiers[order[i]].minBest).toBeGreaterThanOrEqual(lootTiers[order[i - 1]].minBest)
      expect(lootTiers[order[i]].qtyMul).toBeGreaterThanOrEqual(lootTiers[order[i - 1]].qtyMul)
    }
  })

  it('une boîte normale ne donne aucun cadeau épique ou légendaire', () => {
    expect(lootTiers.normal.weights[2]).toBe(0)
    expect(lootTiers.normal.weights[3]).toBe(0)
  })

  it('l\'épique a au moins 3× plus de cadeaux épiques+ que la rare', () => {
    const share = (id: LootTierId) => {
      const w = lootTiers[id].weights
      return (w[2] + w[3]) / w.reduce((a, b) => a + b, 0)
    }
    expect(share('epic')).toBeGreaterThanOrEqual(share('rare') * 3)
  })
})

describe('cosmétiques', () => {
  it('chaque choix de chambre gagné en boîte existe au catalogue', async () => {
    const { cosmetics } = await import('~/data/cosmetics')
    const { roomDecors, roomFrames, roomWalls } = await import('~/data/room')
    const wanted = [
      ...roomDecors,
      ...roomFrames,
      ...roomWalls,
    ].flatMap(c => c.cosmetic ?? [])
    expect(wanted.sort()).toEqual(cosmetics.filter(c => c.kind === 'room').map(c => c.id).sort())
  })
})

describe('visuels des objets de loot box', () => {
  it('chaque objet des pools existe et a un visuel propre', async () => {
    const { allItems } = await import('~/data/items')
    const { itemVisualKey } = await import('~/utils/itemVisual')
    const ids = new Set<string>()
    Object.values(lootFamilies).flat().forEach(id => ids.add(id))
    for (const slots of Object.values(treasures)) {
      for (const slot of slots)
        slot.ids.forEach(id => ids.add(id))
    }
    const owner = new Map<string, string>()
    for (const id of ids) {
      const item = allItems.find(i => i.id === id)
      expect(item, `objet inconnu : ${id}`).toBeDefined()
      expect(item!.icon || item!.image, `${id} sans visuel`).toBeTruthy()
      const key = itemVisualKey(item!)
      expect(owner.get(key), `${id} a le même visuel que ${owner.get(key)}`).toBeUndefined()
      owner.set(key, id)
    }
  })
})
