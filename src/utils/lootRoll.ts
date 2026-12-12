import type { LootEntry, LootGift, LootPity, LootRarity, LootTier } from '~/type/lootbox'
import { lootPools } from '~/data/lootbox/pools'
import { LOOT_PITY } from '~/data/lootbox/tiers'

/** Générateur de nombres dans [0, 1). Injectable pour les tests. */
export type Rng = () => number

export interface RollResult {
  gifts: LootGift[]
  pity: LootPity
}

function pickRarity(weights: LootTier['weights'], rng: Rng): LootRarity {
  const total = weights.reduce((a, b) => a + b, 0)
  let r = rng() * total
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i]
    if (r < 0)
      return i as LootRarity
  }
  return 0
}

function intBetween([min, max]: readonly [number, number], rng: Rng): number {
  return min + Math.floor(rng() * (max - min + 1))
}

function pickEntry(rarity: LootRarity, rng: Rng, itemOnly: boolean): LootEntry {
  const all = lootPools[rarity]
  const pool = itemOnly
    ? all.filter(e => e.kind === 'item')
    : all
  return pool[Math.floor(rng() * pool.length)]
}

/** Les cadeaux courants gagnent en quantité dans les boîtes hautes ; pas les trophées rares. */
function scale(qty: number, rarity: LootRarity, kind: LootEntry['kind'], mul: number): number {
  return rarity <= 1 || kind === 'currency'
    ? Math.max(1, Math.round(qty * mul))
    : qty
}

function makeGift(rarity: LootRarity, rng: Rng, itemOnly = false, mul = 1): LootGift {
  const entry = pickEntry(rarity, rng, itemOnly)
  if (entry.kind === 'currency') {
    return {
      kind: 'currency',
      currency: entry.currency,
      qty: scale(intBetween(entry.qty, rng), rarity, 'currency', mul),
      rarity,
    }
  }
  const id = entry.ids[Math.floor(rng() * entry.ids.length)]
  return {
    kind: 'item',
    id,
    qty: scale(intBetween(entry.qty, rng), rarity, 'item', mul),
    rarity,
  }
}

/**
 * Tire le contenu d'une boîte. Fonction pure : le même `rng` et la même
 * pitié donnent le même résultat.
 *
 * - le premier cadeau tiré est toujours un objet (jamais seulement de l'argent) ;
 * - pitié : après `LOOT_PITY.epic` boîtes sans épique, un cadeau est relevé à
 *   épique ; idem pour le légendaire après `LOOT_PITY.legendary` ;
 * - les cadeaux sont rendus du moins rare au plus rare.
 */
export function rollBox(tier: LootTier, rng: Rng, pity: LootPity): RollResult {
  const rarities: LootRarity[] = Array.from({ length: tier.gifts }, () => pickRarity(tier.weights, rng))

  const raise = (to: LootRarity) => {
    rarities[rarities.indexOf(Math.max(...rarities) as LootRarity)] = to
  }
  // La pitié ne s'applique pas aux boîtes qui n'ont pas vocation à donner d'épique.
  const can = (_to: LootRarity) => !tier.noPity
  if (can(3) && pity.legendary >= LOOT_PITY.legendary && !rarities.includes(3))
    raise(3)
  if (can(2) && pity.epic >= LOOT_PITY.epic && !rarities.some(r => r >= 2))
    raise(2)
  // Garantie du niveau : le meilleur cadeau est au moins `minBest`.
  if (Math.max(...rarities) < tier.minBest)
    raise(tier.minBest)

  const gifts = rarities.map((r, i) => makeGift(r, rng, i === 0, tier.qtyMul))
  gifts.sort((a, b) => a.rarity - b.rarity)

  const best = Math.max(...gifts.map(g => g.rarity))
  return {
    gifts,
    pity: {
      epic: best >= 2
        ? 0
        : pity.epic + 1,
      legendary: best >= 3
        ? 0
        : pity.legendary + 1,
    },
  }
}
