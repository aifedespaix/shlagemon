import type { DexShlagemon } from '~/type/shlagemon'
import { GENE_SPREAD, GENE_STATS } from './genes'

export interface Ranked<T> { item: T, value: number }

/** Les meilleurs, valeurs nulles exclues (un podium vide reste vide). */
export function podium<T>(items: readonly T[], value: (item: T) => number, size = 3): Ranked<T>[] {
  return items
    .map(item => ({
      item,
      value: value(item),
    }))
    .filter(entry => entry.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, size)
}

export const RARITY_BANDS = [
  { label: '1-24', min: 1 },
  { label: '25-49', min: 25 },
  { label: '50-74', min: 50 },
  { label: '75-99', min: 75 },
  { label: '100', min: 100 },
  { label: '101+', min: 101 },
] as const

/** Répartition des raretés ; la tranche au-delà de 100 n'existe qu'avec l'anomalie. */
export function rarityHistogram(mons: readonly Pick<DexShlagemon, 'rarity'>[], beyond: boolean) {
  const bands = RARITY_BANDS.slice(0, beyond
    ? RARITY_BANDS.length
    : -1)
  return bands.map((band, i) => {
    const max = bands[i + 1]?.min ?? Number.POSITIVE_INFINITY
    return {
      label: band.label,
      count: mons.filter(m => m.rarity >= band.min && m.rarity < max).length,
    }
  })
}

export function hasPerfectGenes(mon: Pick<DexShlagemon, 'genes'>): boolean {
  return GENE_STATS.every(stat => mon.genes?.[stat] === GENE_SPREAD)
}

/** Heures et minutes, sans plafond (contrairement aux comptes à rebours). */
export function formatPlaytime(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  return hours
    ? `${hours} h ${String(minutes % 60).padStart(2, '0')}`
    : `${minutes} min`
}
