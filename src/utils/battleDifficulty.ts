import type { TypeName } from '~/type'
import { getTypeMultiplier } from '~/utils/combat'

/**
 * Estimation de la difficulté d'un combat entre ton Shlagémon actif et un
 * ennemi. Fonction pure : aucun accès au store, tout est passé en paramètre.
 *
 * Modèle (déterministe, sans tirage aléatoire) :
 * - chaque camp frappe une fois par `tickMs` (dégâts moyens par coup) ;
 * - un clic inflige `CLICK_DAMAGE` PV à l'ennemi, sans tenir compte de sa défense ;
 * - `tKill(r)` = PV ennemi / (dégâts auto par seconde + r clics/s × CLICK_DAMAGE) ;
 * - `tDie` = PV du joueur / dégâts auto de l'ennemi par seconde ;
 * - `marge(r) = tDie / tKill(r)` : > 1 signifie que le joueur gagne.
 */

/** PV retirés par un clic (voir `battle.clickAttack`). */
export const CLICK_DAMAGE = 10
/** Cadence de clics « tranquille » : quelques tapotements. */
export const CASUAL_CLICKS_PER_SECOND = 2
/** Cadence de clics « à fond » : proche du plafond de 5 clics/s imposé par le throttle. */
export const FRANTIC_CLICKS_PER_SECOND = 4
/** Marge exigée pour qu'une victoire sans cliquer soit jugée « facile ». */
export const EASY_MARGIN = 1.5

export type DifficultyLevel = 'easy' | 'medium' | 'hard' | 'dangerous' | 'deadly'

export const DIFFICULTY_LEVELS: readonly DifficultyLevel[] = [
  'easy',
  'medium',
  'hard',
  'dangerous',
  'deadly',
]

export interface DifficultyInput {
  /** Dégâts moyens d'un coup automatique du joueur sur l'ennemi. */
  playerHit: number
  /** Dégâts moyens d'un coup automatique de l'ennemi sur le joueur. */
  enemyHit: number
  /** PV actuels du joueur (≤ 0 : traité comme PV pleins, le combat soigne au départ). */
  playerHp: number
  playerMaxHp: number
  /** PV actuels de l'ennemi. */
  enemyHp: number
  /** Délai entre deux coups d'un même camp, en ms. */
  tickMs?: number
}

export interface DifficultyEstimate {
  level: DifficultyLevel
  /** Secondes pour vaincre l'ennemi sans cliquer (Infinity si impossible). */
  secondsToWin: number
  /** Secondes avant d'être vaincu par l'ennemi (Infinity si l'ennemi ne blesse pas). */
  secondsToLose: number
  /** Marge sans cliquer (> 1 : victoire seule). */
  margin: number
  /** Clics/s minimum pour gagner, 0 si inutile, null si même à fond ça ne suffit pas. */
  clicksNeeded: number | null
}

function margin(input: Required<DifficultyInput>, clicksPerSecond: number): number {
  const second = input.tickMs / 1000
  const dps = input.playerHit / second + clicksPerSecond * CLICK_DAMAGE
  const tKill = dps > 0
    ? input.enemyHp / dps
    : Infinity
  const tDie = input.enemyHit > 0
    ? input.playerHp / (input.enemyHit / second)
    : Infinity
  if (tKill === 0)
    return Infinity
  return tDie / tKill
}

/** Palier de difficulté et chiffres associés. Voir les seuils dans `margin`. */
export function estimateDifficulty(raw: DifficultyInput): DifficultyEstimate {
  const input: Required<DifficultyInput> = {
    ...raw,
    tickMs: raw.tickMs ?? 1000,
    playerHp: raw.playerHp > 0
      ? raw.playerHp
      : raw.playerMaxHp,
  }
  const second = input.tickMs / 1000
  const auto = margin(input, 0)
  let level: DifficultyLevel
  let clicksNeeded: number | null
  if (auto >= EASY_MARGIN) {
    level = 'easy'
    clicksNeeded = 0
  }
  else if (auto >= 1) {
    level = 'medium'
    clicksNeeded = 0
  }
  else if (margin(input, CASUAL_CLICKS_PER_SECOND) >= 1) {
    level = 'hard'
    clicksNeeded = CASUAL_CLICKS_PER_SECOND
  }
  else if (margin(input, FRANTIC_CLICKS_PER_SECOND) >= 1) {
    level = 'dangerous'
    clicksNeeded = FRANTIC_CLICKS_PER_SECOND
  }
  else {
    level = 'deadly'
    clicksNeeded = null
  }
  const dps = input.playerHit / second
  return {
    level,
    secondsToWin: dps > 0
      ? input.enemyHp / dps
      : Infinity,
    secondsToLose: input.enemyHit > 0
      ? input.playerHp / (input.enemyHit / second)
      : Infinity,
    margin: auto,
    clicksNeeded,
  }
}

/**
 * Dégâts moyens d'un coup automatique, sans variance aléatoire (moyenne 1) :
 * `attack × bonus × avantage de type × 100 / (100 + défense)`. Les types de
 * l'attaquant sont utilisés en alternance, on prend donc la moyenne.
 * Le critique (1 chance sur 50, ×2) ajoute 2 % en moyenne.
 */
export function averageHit(opts: {
  /** Attaque après bonus (potions, objets, global, musique, shiny). */
  attack: number
  attackerTypes: readonly TypeName[]
  defenderTypes: readonly TypeName[]
  /** Défense effective de la cible, déjà multipliée par ses bonus. */
  defense: number
  /** Réduction supplémentaire des dégâts subis (bonus global du joueur en défense). */
  defenseBonus?: number
}): number {
  const types = opts.attackerTypes.length
    ? opts.attackerTypes
    : (['normal'] as TypeName[])
  const typeAverage = types
    .map(atk => opts.defenderTypes
      .map(def => getTypeMultiplier(atk, def).multiplier)
      .reduce((acc, cur) => acc * cur, 1))
    .reduce((acc, cur) => acc + cur, 0) / types.length
  const raw = opts.attack * typeAverage * 1.02 * (100 / (100 + opts.defense)) / (opts.defenseBonus ?? 1)
  return Math.max(1, raw)
}
