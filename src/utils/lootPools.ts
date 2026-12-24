import type { LootContext, LootEntry, LootRarity } from '~/type/lootbox'
import { cosmetics } from '~/data/cosmetics'
import { allItems } from '~/data/items'
import { anomalyCommons, consumableQtyByFloor, consumableQtyByRarity, consumableSlots, consumableWeightByRarity, COSMETIC_WEIGHT, craftedTreasures, currencies, EVOLUTION_ITEMS, treasures } from '~/data/lootbox/pools'
import { scaledRange } from '~/utils/lootEconomy'
import { lootFamilies } from '~/utils/lootFloor'

const uniqueIds = new Set<string>(allItems.filter(i => 'unique' in i && i.unique).map(i => i.id))

/** Vrai si l'objet est unique (un seul exemplaire possible chez le joueur). */
export function isUniqueItem(id: string): boolean {
  return uniqueIds.has(id)
}

/**
 * Contenus possibles d'une rareté, résolus pour CE joueur :
 * - objets courants : le palier le plus haut qu'il connaît, jamais un palier codé en dur ;
 * - objets rares : sans les uniques qu'il a déjà ;
 * - monnaies : indexées sur son économie (gain d'une victoire, d'un roi, du labo).
 *
 * @param rarity Rareté du cadeau.
 * @param ctx Ce que le joueur a débloqué.
 * @param exclude Objets à écarter en plus de `ctx.owned` (ex. déjà tirés dans la même boîte).
 */
export function buildLootPool(rarity: LootRarity, ctx: LootContext, exclude: ReadonlySet<string> = new Set()): LootEntry[] {
  const pool: LootEntry[] = []

  const weight = consumableWeightByRarity[rarity] ?? 0
  if (weight > 0) {
    for (const slot of consumableSlots) {
      const floor = ctx.floors[slot.family] ?? -1
      if (floor < 0 && !slot.always)
        continue
      const step = Math.max(0, floor)
      const ladder = lootFamilies[slot.family]
      const mul = (consumableQtyByRarity[rarity] ?? 1) * (consumableQtyByFloor[step] ?? 1)
      pool.push({
        kind: 'item',
        ids: [ladder[step] as never],
        qty: [
          Math.max(1, Math.round(slot.qty[0] * mul)),
          Math.max(1, Math.round(slot.qty[1] * mul)),
        ],
        weight,
      })
    }
  }

  const crafted = craftedTreasures[rarity].map(slot => ({
    ...slot,
    ids: slot.ids.filter(id => ctx.crafted?.has(id)),
  }))
  // En anomalie, ce qui devient courant quitte sa rareté d'origine.
  const commons = ctx.anomaly
    ? anomalyCommons[rarity]
    : []
  const demoted = new Set<string>(ctx.anomaly
    ? Object.values(anomalyCommons).flatMap(slots => slots.flatMap(s => s.ids))
    : [])
  const regular = [
    ...treasures[rarity],
    ...crafted,
  ]
    .filter(slot => (slot.minLevel ?? 1) <= (ctx.level ?? 1))
    .map(slot => ({
      ...slot,
      ids: slot.ids.filter(id => !demoted.has(id)),
    }))
  for (const slot of [
    ...regular,
    ...commons,
  ]) {
    const ids = slot.ids.filter((id) => {
      if (EVOLUTION_ITEMS.has(id))
        return !!ctx.evolutions?.has(id) && !exclude.has(id)
      return !(isUniqueItem(id) && (ctx.owned.has(id) || exclude.has(id)))
    })
    if (ids.length) {
      pool.push({
        kind: 'item',
        ids,
        qty: slot.qty,
        weight: slot.weight,
      })
    }
  }

  // Un seul cosmétique par boîte, et jamais un déjà gagné.
  if (rarity === 3 && ctx.cosmetics && !cosmetics.some(c => exclude.has(c.id))) {
    const ids = cosmetics
      .filter(c => !ctx.cosmetics!.has(c.id) && (!c.anomaly || ctx.anomaly))
      .map(c => c.id)
    if (ids.length)
      pool.push({ kind: 'cosmetic', ids, weight: COSMETIC_WEIGHT })
  }

  const units = {
    wins: ctx.dollarsPerWin,
    kings: ctx.diamondsPerKing,
    minutes: ctx.shlagpurPerMinute,
    chips: ctx.casino ? 1 : 0,
    shares: ctx.etronPerWin ?? 0,
  }
  for (const slot of currencies[rarity]) {
    const unit = units[slot.unit]
    if (unit <= 0)
      continue
    pool.push({
      kind: 'currency',
      currency: slot.currency,
      qty: scaledRange(unit, slot.range, slot.min),
      weight: slot.weight,
    })
  }

  return pool
}
