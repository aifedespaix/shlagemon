import type { LootEntry, LootRarity, LootTierId } from '~/type/lootbox'
import { describe, expect, it } from 'vitest'
import { applyLootFloor, floorIndexes } from '~/utils/lootFloor'
import { lootPools } from './pools'
import { lootTiers } from './tiers'

/** Valeur relative d'un cadeau selon sa rareté (ordre de grandeur du prix). */
const VALUE: Record<LootRarity, number> = { 0: 1, 1: 6, 2: 40, 3: 300 }
const order: LootTierId[] = ['normal', 'rare', 'epic', 'legendary']

function idsOf(entry: LootEntry): string[] {
  return entry.kind === 'item'
    ? [...entry.ids]
    : []
}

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
  it('chaque objet exact n\'appartient qu\'à une seule rareté', () => {
    const seen = new Map<string, number>()
    for (const r of [0, 1, 2, 3] as const) {
      for (const e of lootPools[r]) {
        for (const id of idsOf(e)) {
          expect(seen.has(id), `${id} est dans les raretés ${seen.get(id)} et ${r}`).toBe(false)
          seen.set(id, r)
        }
      }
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

  it('le plancher ne transforme jamais un cadeau normal en objet hyper', () => {
    const floors = floorIndexes(['hyper-xp-potion', 'hyper-potion'])
    const g = {
      kind: 'item',
      id: 'xp-potion',
      qty: 1,
      rarity: 0,
    } as const
    expect((applyLootFloor(g, floors) as { id: string }).id).toBe('super-xp-potion')
  })
})

describe('visuels des objets de loot box', () => {
  it('chaque objet des pools existe et a un visuel propre', async () => {
    const { allItems } = await import('~/data/items')
    const { itemVisualKey } = await import('~/utils/itemVisual')
    const ids = new Set<string>()
    for (const pool of Object.values(lootPools)) {
      for (const e of pool)
        idsOf(e).forEach(id => ids.add(id))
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
