import type { AsteroidType } from '~/modules/three/laboratoryScene'

/** Délai max entre deux astéroïdes détruits pour garder le combo. */
export const COMBO_WINDOW_MS = 2500
/** Après la fenêtre, le combo redescend d'un cran toutes les 400 ms au lieu de tomber à zéro. */
export const COMBO_DECAY_STEP_MS = 400
/** Un tir dans le vide retire au moins ce nombre de points de combo. */
export const COMBO_MISS_PENALTY = 10
/** Part du combo perdue sur un raté quand le combo est haut : plus on monte, plus l'erreur coûte. */
export const COMBO_MISS_RATIO = 0.25

/** Points de combo perdus sur un tir dans le vide : 10 au minimum, un quart du combo au-delà de 40. */
export function comboMissPenalty(combo: number): number {
  return Math.max(COMBO_MISS_PENALTY, Math.ceil(combo * COMBO_MISS_RATIO))
}

/** Tir frénétique : durée, recharge avant de pouvoir le regagner, cadence de la rafale. */
export const FRENZY_SECONDS = 6
export const FRENZY_COOLDOWN_SECONDS = 40
export const FRENZY_INTERVAL_MS = 90

/**
 * Au doigt, la rafale est plus lente, vise moins toute seule et paie moitié moins :
 * sinon un pouce posé au milieu de l'écran suffisait à enchaîner les combats. La
 * souris ne change pas.
 */
export const TOUCH_FRENZY_INTERVAL_MS = 150
/** Rayon d'aide à la visée de la rafale tactile (coordonnées écran, hauteur = 2). */
export const TOUCH_FRENZY_AIM_RADIUS = 0.16
export const TOUCH_FRENZY_GAIN_FACTOR = 0.5

/** Gain d'un tir selon le mode : la rafale tactile paie moitié moins. */
export function frenzyShotReward(reward: number, input: { touch: boolean, frenzy: boolean }): number {
  return input.touch && input.frenzy
    ? Math.round(reward * TOUCH_FRENZY_GAIN_FACTOR)
    : reward
}

/** Multiplicateur de Shlagpur selon la longueur du combo : ×1, ×2 (5), ×3 (10), ×4 (20), puis ×5 (35) jusqu'à ×10 (100). */
export function comboMultiplier(combo: number): number {
  if (combo >= 100)
    return 10
  if (combo >= 75)
    return 8
  if (combo >= 50)
    return 6
  if (combo >= 35)
    return 5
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

/** Facteurs de Shlagpur au tir manuel : un Taurus vaut 5 fois sa taille, un petit doré 15 fois. */
export const RELIC_REWARD_FACTOR = 5
export const GOLDEN_REWARD_FACTOR = 15

/** Shlagpur d'un astéroïde : base de taille, × combo, × 5 pour un Taurus, × 15 pour un doré. */
export function asteroidReward(base: number, type: AsteroidType, multiplier: number): number {
  const factor = type === 'golden'
    ? GOLDEN_REWARD_FACTOR
    : type === 'relic'
      ? RELIC_REWARD_FACTOR
      : 1
  return base * multiplier * factor
}

/** Le tireur automatique paie à plat : base moyenne par astéroïde, × 4 pour un doré (pas de bonus de taille ni de Taurus). */
export const AUTO_GOLDEN_FACTOR = 4
export function autoAsteroidReward(type: AsteroidType, baseReward: number): number {
  return baseReward * (type === 'golden'
    ? AUTO_GOLDEN_FACTOR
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

export function canBeginWave(input: { directType: AsteroidType, waveActive: boolean, encounterIdle: boolean, researchReady: boolean, fightsDisabled?: boolean }): boolean {
  return !input.fightsDisabled && isTaurus(input.directType) && !input.waveActive && input.encounterIdle && input.researchReady
}

/** Le signal du Taurus de la vague reste ouvert ce temps, puis se coupe. */
export const RELIC_WINDOW_OPEN_MS = 15_000
/** Pause sans Taurus avant la réouverture du signal (le temps ne s'écoule pas pendant un dialogue). */
export const RELIC_WINDOW_CLOSED_MS = 60_000

export interface RelicWindow {
  /** Les Taurus peuvent apparaître (jauge pleine, signal ouvert). */
  open: boolean
  /** Millisecondes restantes avant le prochain changement d'état. */
  remainingMs: number
}

/**
 * Cycle du signal quand la jauge de recherche est pleine : 15 s de Taurus
 * fréquents, puis 60 s sans aucun Taurus (pour farmer uniquement des points),
 * puis de nouveau 15 s, etc.
 *
 * @param readyMs - Temps de jeu actif écoulé depuis que la jauge est pleine.
 */
export function relicWindow(readyMs: number): RelicWindow {
  const cycle = RELIC_WINDOW_OPEN_MS + RELIC_WINDOW_CLOSED_MS
  const t = ((Math.max(0, readyMs) % cycle) + cycle) % cycle
  return t < RELIC_WINDOW_OPEN_MS
    ? { open: true, remainingMs: RELIC_WINDOW_OPEN_MS - t }
    : { open: false, remainingMs: cycle - t }
}

/** Le curseur de la souris est caché dans la zone de tir (le viseur le remplace), jamais sur un bouton ni au toucher. */
export function shouldHideCursor(input: { pointerType: string, interactive: boolean, overControl: boolean }): boolean {
  return input.pointerType === 'mouse' && input.interactive && !input.overControl
}
