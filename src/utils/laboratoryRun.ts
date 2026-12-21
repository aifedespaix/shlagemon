import type { AsteroidType } from '~/modules/three/laboratoryScene'

/** Délai max entre deux astéroïdes détruits pour garder le combo. */
export const COMBO_WINDOW_MS = 2500

/** Multiplicateur de Shlagpur selon la longueur du combo : ×1, ×2 (5), ×3 (10), ×4 (20). */
export function comboMultiplier(combo: number): number {
  if (combo >= 20)
    return 4
  if (combo >= 10)
    return 3
  if (combo >= 5)
    return 2
  return 1
}

/** La recherche avance seule d'un point toutes les 30 s (c'était 10 s : le tir ne servait à rien). */
export const PASSIVE_RESEARCH_INTERVAL_MS = 30_000

/** Points de recherche gagnés par astéroïde détruit. Les reliques restent la vraie source. */
export function researchGain(type: AsteroidType, multiplier: number): number {
  switch (type) {
    case 'relic':
      return multiplier >= 3
        ? 2
        : 1
    case 'golden':
      return 0.5
    default:
      return 0.2
  }
}

/** Shlagpur d'un astéroïde : base de taille, × combo, × 4 pour un astéroïde doré. */
export function asteroidReward(base: number, type: AsteroidType, multiplier: number): number {
  return base * multiplier * (type === 'golden'
    ? 4
    : 1)
}

export const WAVE_DURATION_MS = 25_000

/** Astéroïdes à détruire pendant la vague : 12 pour la première, +3 par légendaire, 30 au plus. */
export function waveTarget(encounters: number): number {
  return Math.min(12 + 3 * Math.max(0, encounters), 30)
}

/** Part de la jauge conservée après une vague ratée. */
export const WAVE_FAIL_KEEP_RATIO = 0.5

/**
 * Seul un tir direct sur un Taurus (relique) peut lancer la vague, donc le
 * combat d'élite : ni un astéroïde entraîné par une explosion volatile, ni le
 * tireur automatique, ni la surcharge, ni la recherche passive.
 */
export function isTaurus(type: AsteroidType): boolean {
  return type === 'relic'
}

/** Cibles que le tireur et les explosions en chaîne peuvent détruire : jamais un Taurus. */
export function isAutoTarget(type: AsteroidType): boolean {
  return !isTaurus(type)
}

export function canBeginWave(input: { directType: AsteroidType, waveActive: boolean, encounterIdle: boolean, researchReady: boolean }): boolean {
  return isTaurus(input.directType) && !input.waveActive && input.encounterIdle && input.researchReady
}
