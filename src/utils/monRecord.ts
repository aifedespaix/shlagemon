import type { DexShlagemon } from '~/type/shlagemon'

/**
 * Compteurs d'un Shlagémon pour l'écran de statistiques. Taille fixe : ils
 * suivent l'évolution et s'additionnent en cas de fusion.
 */
export interface MonRecord {
  /** Captures faites sous d'anciennes formes (`captureCount` repart à 1 à l'évolution). */
  captures?: number
  fights?: number
  /** K.-O. mis à l'adversaire. */
  kos?: number
  /** K.-O. subis. */
  downs?: number
  /** Temps passé en Shlagémon principal (secondes). */
  mainSec?: number
  bestHit?: number
  burnouts?: number
}

export function totalCaptures(mon: Pick<DexShlagemon, 'captureCount' | 'record'>): number {
  return (mon.captureCount ?? 1) + (mon.record?.captures ?? 0)
}

/** Additionne deux fiches de compteurs (le plus gros coup garde le maximum). */
export function mergeRecords(a: MonRecord = {}, b: MonRecord = {}): MonRecord {
  const sum = (key: keyof MonRecord) => (a[key] ?? 0) + (b[key] ?? 0)
  return {
    captures: sum('captures'),
    fights: sum('fights'),
    kos: sum('kos'),
    downs: sum('downs'),
    mainSec: sum('mainSec'),
    burnouts: sum('burnouts'),
    bestHit: Math.max(a.bestHit ?? 0, b.bestHit ?? 0),
  }
}
