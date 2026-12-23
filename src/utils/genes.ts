import type { DexShlagemon } from '~/type/shlagemon'

/**
 * Tirage individuel : chaque Shlagémon a ses PV, son attaque et sa défense
 * décalés de −5 à +5 %, fixés à la capture. Un doublon garde la meilleure
 * valeur de chaque stat, donc deux parties finissent par se rejoindre à force
 * de rechasser. Absent = 0 partout.
 */
export const GENE_STATS = ['hp', 'attack', 'defense'] as const
export type GeneStat = typeof GENE_STATS[number]
export type Genes = Record<GeneStat, number>

export const GENE_SPREAD = 5

export function rollGenes(rng: () => number = Math.random): Genes {
  const roll = () => Math.min(GENE_SPREAD, Math.floor(rng() * (GENE_SPREAD * 2 + 1)) - GENE_SPREAD)
  return {
    hp: roll(),
    attack: roll(),
    defense: roll(),
  }
}

/** Multiplicateur d'une stat (0,95 à 1,05). */
export function geneFactor(mon: Pick<DexShlagemon, 'genes'>, stat: GeneStat): number {
  return (100 + (mon.genes?.[stat] ?? 0)) / 100
}

/** Générateur reproductible (FNV-1a puis mulberry32) à partir d'un texte. */
export function seededRng(seed: string): () => number {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++)
    h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  return () => {
    h = (h + 0x6D2B79F5) | 0
    let t = Math.imul(h ^ (h >>> 15), 1 | h)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Tirage unique d'un Shlagémon obtenu avant cette mécanique. Il découle de son
 * id : recharger la partie (ou réimporter la sauvegarde) ne le retire jamais.
 * Les stats actuelles sont mises à l'échelle telles quelles, pour ne pas perdre
 * ce qui n'est pas recalculable (ultra, sabotage).
 */
export function assignLegacyGenes(mon: DexShlagemon): void {
  if (mon.genes)
    return
  mon.genes = rollGenes(seededRng(mon.id))
  const hpRatio = mon.hp > 0
    ? mon.hpCurrent / mon.hp
    : 1
  for (const stat of GENE_STATS) {
    if (mon[stat] > 0)
      mon[stat] = Math.max(1, Math.floor(mon[stat] * geneFactor(mon, stat)))
  }
  mon.hpCurrent = Math.round(mon.hp * hpRatio)
}

/**
 * Garde dans `target` le meilleur tirage de chaque stat entre lui et `incoming`.
 * Ne recalcule pas les stats : à faire suivre de `applyCurrentStats`.
 *
 * @returns Les stats qui ont progressé.
 */
export function mergeGenes(target: DexShlagemon, incoming: Pick<DexShlagemon, 'genes'>): GeneStat[] {
  const mine = target.genes ?? { hp: 0, attack: 0, defense: 0 }
  const theirs = incoming.genes
  if (!theirs)
    return []
  const improved = GENE_STATS.filter(stat => theirs[stat] > mine[stat])
  if (improved.length) {
    target.genes = {
      hp: Math.max(mine.hp, theirs.hp),
      attack: Math.max(mine.attack, theirs.attack),
      defense: Math.max(mine.defense, theirs.defense),
    }
  }
  return improved
}
