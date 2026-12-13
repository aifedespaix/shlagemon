/**
 * Familles d'objets à paliers : du plus faible au plus fort. Une boîte
 * donne toujours le meilleur palier que le joueur possède ou peut acheter
 * (voir `floorIndexes`), quelle que soit la rareté du cadeau : la rareté joue
 * sur la quantité, pas sur le palier. Seuls les trois premiers paliers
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
