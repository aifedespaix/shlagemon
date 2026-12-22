import { AUTO_GOLDEN_FACTOR } from '~/utils/laboratoryRun'

/**
 * Tireur automatique du laboratoire : bombes lancées seules sur le champ
 * d'astéroïdes, améliorées avec des Schlags purs.
 *
 * Gain moyen par minute = (60 / cadence) × précision × astéroïdes × 2,5 × chaîne
 * × (1 + critique × (puissance − 1)). 2,6 SP/min au départ, ≈ 1 500 au niveau
 * maximum partout (≈ 10 Master Shlagéballs par minute), chaîne pleine.
 */

export type AutoTrackId = 'cadence' | 'precision' | 'density' | 'chain' | 'crit'

export const AUTO_TRACK_IDS: readonly AutoTrackId[] = [
  'cadence',
  'precision',
  'density',
  'chain',
  'crit',
]

export const AUTO_MAX_LEVEL = 10

/** Récompense moyenne d'un astéroïde (taille 1 à 5), base du modèle d'équilibrage. */
export const AUTO_AVG_ASTEROID_REWARD = 2.5

/** Part des astéroïdes visés qui sont dorés (8 % d'apparition, hors Taurus) et leur facteur de gain au tireur. */
export const AUTO_GOLDEN_SHARE = 0.085

/** Coût du premier niveau et croissance par niveau, par piste. */
const TRACK_COST: Record<AutoTrackId, { base: number, growth: number }> = {
  cadence: { base: 80, growth: 1.98 },
  precision: { base: 60, growth: 1.9 },
  density: { base: 120, growth: 1.95 },
  chain: { base: 180, growth: 1.98 },
  crit: { base: 220, growth: 1.98 },
}

/** Bonus de chaîne gagné par bombe réussie. */
export const CHAIN_STEP = 0.5

export type AutoLevels = Record<AutoTrackId, number>

export function emptyLevels(): AutoLevels {
  return {
    cadence: 0,
    precision: 0,
    density: 0,
    chain: 0,
    crit: 0,
  }
}

function clampLevel(n: number): number {
  return Math.min(AUTO_MAX_LEVEL, Math.max(0, Math.floor(n)))
}

/** Prix du niveau suivant (`level` = niveau actuel), `null` au maximum. */
export function autoCost(track: AutoTrackId, level: number): number | null {
  const n = clampLevel(level)
  if (n >= AUTO_MAX_LEVEL)
    return null
  const { base, growth } = TRACK_COST[track]
  const value = base * growth ** n
  const step = value > 2000
    ? 50
    : 10
  return Math.round(value / step) * step
}

/** Secondes entre deux bombes : 60 s → 10 s. */
export function autoInterval(level: number): number {
  return 60 * (1 / 6) ** (clampLevel(level) / 10)
}

/** Probabilité de toucher : 50 % → 100 %. */
export function autoPrecision(level: number): number {
  return 0.5 + 0.05 * clampLevel(level)
}

/** Astéroïdes visés par bombe (moyenne) : 2 → 10. */
export function autoDensity(level: number): number {
  return 2 + 0.8 * clampLevel(level)
}

/** Bonus de chaîne maximal (le multiplicateur va de ×1 à ×(1 + ce bonus)) : ×1 → ×5,7. */
export function autoChainMax(level: number): number {
  return 0.47 * clampLevel(level)
}

/** Chance de coup critique : 5 % → 25 %. */
export function autoCritChance(level: number): number {
  return 0.05 + 0.02 * clampLevel(level)
}

/** Multiplicateur d'un critique : ×2 → ×4. */
export function autoCritPower(level: number): number {
  return 2 + 0.2 * clampLevel(level)
}

/** Nombre entier d'astéroïdes pour une bombe (tirage de l'arrondi). */
export function rollDensity(level: number, random: number = Math.random()): number {
  const d = autoDensity(level)
  const base = Math.floor(d)
  return base + (random < d - base
    ? 1
    : 0)
}

export interface AutoShotRoll {
  hit: boolean
  crit: boolean
}

export function rollShot(levels: AutoLevels, randomHit: number = Math.random(), randomCrit: number = Math.random()): AutoShotRoll {
  const hit = randomHit < autoPrecision(levels.precision)
  return { hit, crit: hit && randomCrit < autoCritChance(levels.crit) }
}

/**
 * Nouveau bonus de chaîne après une bombe du tireur : une réussite la monte,
 * un raté ne la touche jamais. Seul un raté du tir manuel la divise (voir `chainAfterManualMiss`).
 */
export function nextChain(chain: number, hit: boolean, levels: AutoLevels): number {
  const cap = autoChainMax(levels.chain)
  return hit
    ? Math.min(cap, chain + CHAIN_STEP)
    : chain
}

/** Un raté du tir manuel divise la chaîne par deux. */
export function chainAfterManualMiss(chain: number): number {
  return chain / 2
}

/** Multiplicateur de chaîne appliqué au gain d'une bombe. */
export function chainMultiplier(chain: number, levels: AutoLevels): number {
  return 1 + Math.min(Math.max(0, chain), autoChainMax(levels.chain))
}

/** Bonus de chaîne moyen en tir auto : rien ne la fait baisser, elle reste au plafond. */
export function stationaryChain(levels: AutoLevels): number {
  return autoChainMax(levels.chain)
}

/** Gain moyen théorique en SP/min (chaîne à l'équilibre), pour l'affichage. */
export function expectedPerMinute(levels: AutoLevels): number {
  const p = autoPrecision(levels.precision)
  const crit = 1 + autoCritChance(levels.crit) * (autoCritPower(levels.crit) - 1)
  return (60 / autoInterval(levels.cadence)) * p * autoDensity(levels.density) * AUTO_AVG_ASTEROID_REWARD * (1 + AUTO_GOLDEN_SHARE * (AUTO_GOLDEN_FACTOR - 1)) * (1 + stationaryChain(levels)) * crit
}

/** Total des Schlags purs investis dans les niveaux atteints. */
export function investedAt(levels: AutoLevels): number {
  let sum = 0
  for (const id of AUTO_TRACK_IDS) {
    for (let n = 0; n < clampLevel(levels[id]); n++)
      sum += autoCost(id, n) ?? 0
  }
  return sum
}

/** Surcharge : bombe à la demande, débloquée au palier 20 ou, pour les anciennes parties, à cet investissement. */
export const SURCHARGE_UNLOCK_INVESTED = 20_000
export const SURCHARGE_COOLDOWN_MS = 5 * 60_000
export const SURCHARGE_BOOSTED_COOLDOWN_MS = 4 * 60_000
/** Astéroïdes visés (touche toujours) et multiplicateur du gain. */
export const SURCHARGE_COUNT = 12
export const SURCHARGE_POWER = 3

/** Total des niveaux des cinq pistes, et son maximum. */
export const AUTO_MAX_TOTAL = AUTO_TRACK_IDS.length * AUTO_MAX_LEVEL
export function totalLevels(levels: AutoLevels): number {
  return AUTO_TRACK_IDS.reduce((sum, id) => sum + clampLevel(levels[id]), 0)
}

export type AutoMilestoneId = 'lasers' | 'surcharge' | 'recharge' | 'frenzy' | 'passive'

export interface AutoMilestone {
  id: AutoMilestoneId
  /** Total de niveaux à atteindre. */
  at: number
  /** Boîte offerte une seule fois au passage du palier. */
  box?: 'rare' | 'epic'
}

/** Mini bonus tous les dix niveaux, puis le bonus final quand tout est acheté. */
export const AUTO_MILESTONES: readonly AutoMilestone[] = [
  { id: 'lasers', at: 10, box: 'rare' },
  { id: 'surcharge', at: 20 },
  { id: 'recharge', at: 30 },
  { id: 'frenzy', at: 40, box: 'epic' },
  { id: 'passive', at: AUTO_MAX_TOTAL },
]

export function hasMilestone(levels: AutoLevels, id: AutoMilestoneId): boolean {
  const milestone = AUTO_MILESTONES.find(m => m.id === id)
  return !!milestone && totalLevels(levels) >= milestone.at
}

/** Durée du tir frénétique une fois le palier atteint. */
export const FRENZY_BOOSTED_SECONDS = 8

/** Recharge de la surcharge : 5 minutes, 4 une fois le palier atteint. */
export function surchargeCooldownMs(levels: AutoLevels): number {
  return hasMilestone(levels, 'recharge')
    ? SURCHARGE_BOOSTED_COOLDOWN_MS
    : SURCHARGE_COOLDOWN_MS
}

/** Tireur maxé : il continue hors du labo, sans chaîne à tenir, à cette part du rythme du labo. */
export const PASSIVE_SHARE = 0.5
/** Délai entre deux versements passifs. */
export const PASSIVE_INTERVAL_MS = 10_000

/** Schlags purs versés à chaque échéance passive (0 tant que tout n'est pas maxé). */
export function passiveGain(levels: AutoLevels): number {
  if (!AUTO_TRACK_IDS.every(id => levels[id] >= AUTO_MAX_LEVEL))
    return 0
  return Math.round(expectedPerMinute(levels) * PASSIVE_SHARE * (PASSIVE_INTERVAL_MS / 60_000))
}
