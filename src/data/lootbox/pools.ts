import type { LootEntry, LootRarity } from '~/type/lootbox'

function item(qty: [number, number], ...ids: Extract<LootEntry, { kind: 'item' }>['ids'][number][]): LootEntry {
  return { kind: 'item', ids, qty }
}
function money(currency: Extract<LootEntry, { kind: 'currency' }>['currency'], qty: [number, number]): LootEntry {
  return { kind: 'currency', currency, qty }
}

/**
 * Contenus possibles par rareté. Un même objet exact n'apparaît que dans une
 * seule rareté (hiérarchie claire : potion → super → hyper). Rien qui change
 * l'ordre de progression (badges, niveau de capture, multi-XP) ne doit
 * apparaître ici.
 */
export const lootPools: Record<LootRarity, readonly LootEntry[]> = {
  0: [
    item([1, 3], 'potion'),
    item([1, 2], 'defense-potion'),
    item([1, 2], 'attack-potion'),
    item([1, 2], 'vitality-potion'),
    item([1, 2], 'xp-potion'),
    item([1, 2], 'capture-potion'),
    item([3, 8], 'shlageball'),
    money('shlagidolar', [300, 1500]),
  ],
  1: [
    item([1, 3], 'super-potion'),
    item([1, 2], 'super-defense-potion'),
    item([1, 2], 'super-attack-potion'),
    item([1, 2], 'super-vitality-potion'),
    item([1, 2], 'super-xp-potion'),
    item([1, 2], 'super-capture-potion'),
    item([2, 5], 'super-shlageball'),
    item([1, 1], 'oeuf-feu', 'oeuf-eau', 'oeuf-herbe', 'oeuf-psy', 'oeuf-foudre'),
    money('shlagidolar', [2000, 6000]),
  ],
  2: [
    item([1, 2], 'hyper-potion'),
    item([1, 1], 'hyper-defense-potion'),
    item([1, 1], 'hyper-attack-potion'),
    item([1, 1], 'hyper-vitality-potion'),
    item([1, 1], 'hyper-xp-potion'),
    item([1, 1], 'hyper-capture-potion'),
    item([2, 4], 'hyper-shlageball'),
    item([1, 3], 'steroides'),
    item([1, 2], 'shlag-potion'),
    money('shlagidiamond', [3, 8]),
  ],
  3: [
    item([1, 1], 'master-shlag'),
    item([1, 1], 'chromatic-potion'),
    item([1, 1], 'shlag-pure-potion'),
    item([1, 1], 'ultra-steroide'),
    money('shlagpur', [2, 4]),
  ],
}
