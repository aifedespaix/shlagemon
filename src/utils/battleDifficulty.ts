import type { TypeName } from '~/type'
import { getTypeMultiplier } from '~/utils/combat'
import { BASE_CRIT_CHANCE } from '~/utils/implants'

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
 * Le critique (×2) ajoute sa chance en moyenne : 2 % de base, plus avec la
 * puce Neuralienk de la Giga-Usine.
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
  /** Chance de coup critique de l'attaquant (2 % par défaut). */
  critChance?: number
}): number {
  const types = opts.attackerTypes.length
    ? opts.attackerTypes
    : (['normal'] as TypeName[])
  const typeAverage = types
    .map(atk => opts.defenderTypes
      .map(def => getTypeMultiplier(atk, def).multiplier)
      .reduce((acc, cur) => acc * cur, 1))
    .reduce((acc, cur) => acc + cur, 0) / types.length
  const raw = opts.attack * typeAverage * (1 + (opts.critChance ?? BASE_CRIT_CHANCE)) * (100 / (100 + opts.defense)) / (opts.defenseBonus ?? 1)
  return Math.max(1, raw)
}

/** Stats d'un combattant, bonus d'objets et de potions déjà appliqués. */
export interface DuelSide {
  attack: number
  defense: number
  types: readonly TypeName[]
  shiny: boolean
  /** Chance de coup critique (2 % par défaut). */
  critChance?: number
}

/** Bonus du shiny sur l'attaque (voir `battle.attack`). */
const SHINY_ATTACK_BONUS = 1.15

/**
 * Dégâts moyens échangés à chaque coup entre ton Shlagémon et un ennemi,
 * avec les mêmes bonus que le combat : global (Shlagédex) en attaque et en
 * défense pour le joueur, musique et shiny pour les deux camps.
 */
export function duelHits(opts: {
  player: DuelSide
  enemy: DuelSide
  /** `1 + bonus global / 100`. */
  globalBonus: number
  /** `1.1` quand la musique est active, `1` sinon. */
  musicBonus: number
  /** Tempo du combat (`combatTempo(niveau ennemi)`), appliqué aux deux camps. */
  tempo?: number
}): { playerHit: number, enemyHit: number } {
  const { player, enemy, globalBonus, musicBonus } = opts
  const tempo = opts.tempo ?? 1
  const hits = {
    playerHit: averageHit({
      attack: player.attack * globalBonus * musicBonus * (player.shiny ? SHINY_ATTACK_BONUS : 1),
      attackerTypes: player.types,
      defenderTypes: enemy.types,
      defense: enemy.defense,
      critChance: player.critChance,
    }),
    enemyHit: averageHit({
      attack: enemy.attack * (enemy.shiny ? SHINY_ATTACK_BONUS : 1) * musicBonus,
      attackerTypes: enemy.types,
      defenderTypes: player.types,
      defense: player.defense,
      defenseBonus: globalBonus,
    }),
  }
  return { playerHit: hits.playerHit * tempo, enemyHit: hits.enemyHit * tempo }
}

/** Un adversaire d'une série de combats enchaînés. */
export interface GauntletStage {
  /** Dégâts moyens d'un coup du joueur sur cet adversaire. */
  playerHit: number
  /** Dégâts moyens d'un coup de cet adversaire sur le joueur. */
  enemyHit: number
  enemyHp: number
}

export interface GauntletInput {
  stages: readonly GauntletStage[]
  playerMaxHp: number
  /** Part des PV manquants rendue après chaque victoire, en %. */
  healPercent: number
  tickMs?: number
}

export interface GauntletRun {
  survived: boolean
  /** Index de l'adversaire qui met le joueur K.O., `null` s'il survit. */
  fallsAt: number | null
  /** PV restants à la fin (0 en cas de défaite). */
  hpLeft: number
}

/** Ratio de PV restants au-delà duquel une série gagnée sans cliquer est « facile ». */
export const GAUNTLET_EASY_HP_RATIO = 1 / 3

/**
 * Enchaîne les combats avec un seul Shlagémon, comme face à un roi : les PV
 * ne remontent que du soin de victoire. Même modèle que `estimateDifficulty`.
 */
export function runGauntlet(input: GauntletInput, clicksPerSecond: number): GauntletRun {
  const second = (input.tickMs ?? 1000) / 1000
  let hp = input.playerMaxHp
  for (const [index, stage] of input.stages.entries()) {
    const dps = stage.playerHit / second + clicksPerSecond * CLICK_DAMAGE
    const tKill = dps > 0
      ? stage.enemyHp / dps
      : Infinity
    hp -= tKill * stage.enemyHit / second
    if (hp <= 0)
      return { survived: false, fallsAt: index, hpLeft: 0 }
    hp += (input.playerMaxHp - hp) * input.healPercent / 100
  }
  return { survived: true, fallsAt: null, hpLeft: hp }
}

/** Difficulté d'une série de combats et adversaire où tu tombes sans cliquer. */
export interface GauntletEstimate {
  level: DifficultyLevel
  /** Index de l'adversaire qui te met K.O. si tu ne cliques pas, `null` sinon. */
  fallsAt: number | null
  /** PV restants en fin de série sans cliquer, rapportés aux PV max (0 à 1). */
  hpLeftRatio: number
}

/** Palier de difficulté d'une série enchaînée, sur les mêmes seuils de clics. */
export function estimateGauntlet(input: GauntletInput): GauntletEstimate {
  const auto = runGauntlet(input, 0)
  const hpLeftRatio = input.playerMaxHp > 0
    ? auto.hpLeft / input.playerMaxHp
    : 0
  let level: DifficultyLevel
  if (auto.survived) {
    level = hpLeftRatio >= GAUNTLET_EASY_HP_RATIO
      ? 'easy'
      : 'medium'
  }
  else if (runGauntlet(input, CASUAL_CLICKS_PER_SECOND).survived) {
    level = 'hard'
  }
  else if (runGauntlet(input, FRANTIC_CLICKS_PER_SECOND).survived) {
    level = 'dangerous'
  }
  else {
    level = 'deadly'
  }
  return { level, fallsAt: auto.fallsAt, hpLeftRatio }
}
