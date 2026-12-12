import type { LootGift } from '~/type/lootbox'

/**
 * Familles d'objets à paliers : du plus faible au plus fort. Un cadeau d'une
 * famille ne descend jamais sous le meilleur palier que le joueur possède ou
 * peut acheter (voir `floorIndexes`). Seuls les trois premiers paliers
 * existent : les potions Shlag restent des cadeaux rares à part entière.
 */
export const lootFamilies: Record<string, readonly string[]> = {
  heal: ['potion', 'super-potion', 'hyper-potion'],
  defense: ['defense-potion', 'super-defense-potion', 'hyper-defense-potion'],
  attack: ['attack-potion', 'super-attack-potion', 'hyper-attack-potion'],
  vitality: ['vitality-potion', 'super-vitality-potion', 'hyper-vitality-potion'],
  xp: ['xp-potion', 'super-xp-potion', 'hyper-xp-potion'],
  capture: ['capture-potion', 'super-capture-potion', 'hyper-capture-potion'],
  ball: ['shlageball', 'super-shlageball', 'hyper-shlageball'],
}

/**
 * Pour chaque famille, le plus haut palier connu (-1 si aucun).
 * @param knownIds Objets possédés et objets vendus dans les villages débloqués.
 */
export function floorIndexes(knownIds: Iterable<string>): Record<string, number> {
  const known = new Set(knownIds)
  const floors: Record<string, number> = {}
  for (const [family, ladder] of Object.entries(lootFamilies)) {
    let best = -1
    ladder.forEach((id, i) => {
      if (known.has(id))
        best = i
    })
    floors[family] = best
  }
  return floors
}

/** Remonte un cadeau d'objet au plancher de sa famille ; le reste est inchangé. */
export function applyLootFloor(gift: LootGift, floors: Record<string, number>): LootGift {
  if (gift.kind !== 'item')
    return gift
  for (const [family, ladder] of Object.entries(lootFamilies)) {
    const index = ladder.indexOf(gift.id)
    if (index === -1)
      continue
    // Une rareté ne monte pas au-delà de son propre palier : un cadeau
    // « normal » devient au mieux « super », jamais « hyper » (réservé à
    // l'épique) ; les autres raretés gardent leur objet.
    const floor = gift.rarity === 0
      ? Math.min(floors[family] ?? -1, 1)
      : -1
    return index >= floor
      ? gift
      : { ...gift, id: ladder[floor] as typeof gift.id }
  }
  return gift
}
