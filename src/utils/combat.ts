import type { TypeName } from '~/type'
import { ANOMALY_MAX_LEVEL } from '~/constants/progression'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { baseStats, levelBoost } from '~/utils/dexFactory'
import { BASE_CRIT_CHANCE } from '~/utils/implants'

/** Niveau au-delà duquel le tempo de combat ne grandit plus. */
export const TEMPO_MAX_LEVEL = ANOMALY_MAX_LEVEL

/**
 * Tempo des combats selon le niveau de l'ennemi.
 *
 * L'attaque, la défense et les PV montent tous de 4 % par niveau, mais la
 * réduction de dégâts `100 / (100 + défense)` garde une constante fixe : plus
 * la défense grandit, plus chaque coup est amorti, alors que les PV continuent
 * de grimper. Résultat, un combat à niveau égal durait ~13 s au niveau 1 et
 * ~70 s au niveau 100.
 *
 * Ce multiplicateur, appliqué aux deux camps, annule exactement cette dérive
 * pour une défense de référence : il vaut 1 au niveau 1 et ~5,3 au niveau 100.
 * Les deux camps étant accélérés d'autant, l'issue d'un combat, la part de PV
 * perdue et le poids de la rareté, des types et des bonus ne changent pas :
 * seule la durée raccourcit.
 *
 * Le tempo suit le niveau jusqu'à 200 (×224) : sans lui, un combat 200 contre 200
 * durerait des dizaines de minutes. Au-dessus du niveau 100, un ennemi plus
 * fort que ton Shlagémon ne peut jamais le tuer en moins de 3 coups
 * (`minHitsToDie`, voir `useBattleCore`).
 *
 * @param level - Niveau de l'ennemi (le niveau « de la zone »).
 */
export function combatTempo(level: number): number {
  const ref = baseStats.defense
  const defenseAt = (lvl: number) => ref * levelBoost(Math.min(TEMPO_MAX_LEVEL, Math.max(1, lvl)))
  return (100 + defenseAt(level)) / (100 + defenseAt(1))
}

/** Plancher du multiplicateur « boss » : sous 1 quand le tempo du niveau est déjà trop violent pour le joueur. */
export const BOSS_MULTIPLIER_MIN = 0.05
/** Plafond du multiplicateur « boss » (ancienne constante fixe du labo). */
export const BOSS_MULTIPLIER_MAX = 22
/** Nombre de coups visé pour que le joueur vienne à bout du boss. */
export const BOSS_TARGET_HITS_TO_KILL = 10
/** Le boss ne doit jamais tuer le joueur en moins de coups que ça. */
export const BOSS_MIN_HITS_TO_DIE = 3

/**
 * Multiplicateur de dégâts d'un combat de boss (légendaire du labo), appliqué
 * aux deux camps, dérivé de la puissance relative des deux Shlagémon.
 *
 * Il est choisi pour que le joueur ait besoin d'environ `BOSS_TARGET_HITS_TO_KILL`
 * coups, sans que le boss puisse tuer en moins de `BOSS_MIN_HITS_TO_DIE` coups
 * (jamais de one-shot, dans un sens comme dans l'autre). Un boss bien plus
 * fort que le joueur fait donc mal sans le tuer d'un coup, un boss plus faible
 * reste un combat un peu plus long. Borné entre `BOSS_MULTIPLIER_MIN` et `BOSS_MULTIPLIER_MAX`.
 *
 * @param playerHit - Dégâts moyens d'un coup du joueur (tempo compris).
 * @param enemyHit - Dégâts moyens d'un coup du boss (tempo compris).
 * @param playerMaxHp - PV max du joueur.
 * @param enemyMaxHp - PV max du boss.
 */
export function bossDamageMultiplier(
  playerHit: number,
  enemyHit: number,
  playerMaxHp: number,
  enemyMaxHp: number,
): number {
  const toKill = playerHit > 0
    ? enemyMaxHp / (playerHit * BOSS_TARGET_HITS_TO_KILL)
    : BOSS_MULTIPLIER_MAX
  const toSurvive = enemyHit > 0
    ? playerMaxHp / (enemyHit * BOSS_MIN_HITS_TO_DIE)
    : BOSS_MULTIPLIER_MAX
  return Math.min(BOSS_MULTIPLIER_MAX, Math.max(BOSS_MULTIPLIER_MIN, Math.min(toKill, toSurvive)))
}

/**
 * Retourne le multiplicateur de dégâts et l'effet visuel associé
 */
export function getTypeMultiplier(
  attackType: TypeName,
  targetType: TypeName,
): { multiplier: number, effect: 'super' | 'not' | 'normal' } {
  const atk = shlagemonTypes[attackType]
  const def = shlagemonTypes[targetType]
  let base = 1

  if (def.weakness.includes(atk.id))
    base = 1.5 // La cible est faible contre ce type
  else if (def.resistance.includes(atk.id))
    base = 0.5 // La cible résiste à ce type

  const effect: 'super' | 'not' | 'normal'
    = base > 1
      ? 'super'
      : base < 1
        ? 'not'
        : 'normal'

  return { multiplier: base, effect }
}

/**
 * Calcule les dégâts en fonction du type et du multiplicateur.
 *
 * @param base - Attaque de base, bonus compris.
 * @param attackType - Type de l'attaque.
 * @param targetTypes - Type(s) de la cible.
 * @param critChance - Chance de coup critique (×2), 2 % par défaut ; la puce
 *   Neuralienk de la Giga-Usine l'augmente pour les Shlagémons du joueur.
 */
export function computeDamage(
  base: number,
  attackType: TypeName,
  targetTypes: TypeName | TypeName[],
  critChance = BASE_CRIT_CHANCE,
): { damage: number, effect: 'super' | 'not' | 'normal', crit: 'critical' | 'weak' | 'normal' } {
  const types = Array.isArray(targetTypes)
    ? targetTypes
    : [targetTypes]
  const typeMultiplier = types
    .map(t => getTypeMultiplier(attackType, t).multiplier)
    .reduce((acc, cur) => acc * cur, 1)
  const effect: 'super' | 'not' | 'normal'
    = typeMultiplier > 1
      ? 'super'
      : typeMultiplier < 1
        ? 'not'
        : 'normal'
  const variance = 0.8 + Math.random() * 0.4 // entre x0.8 et x1.2
  let multiplier = typeMultiplier * variance
  let crit: 'critical' | 'weak' | 'normal' = 'normal'

  if (Math.random() < critChance) {
    multiplier *= 2
    crit = 'critical'
  }
  else if (variance < 0.85) {
    crit = 'weak'
  }

  const damage = Math.round(base * multiplier)
  return { damage, effect, crit }
}

/**
 * Pause (ms) des attaques automatiques après une capture ratée, pour laisser le temps
 * de relancer une ball sans que les deux Shlagémon se frappent.
 */
export const CAPTURE_FAIL_PAUSE_MS = 800
