import type { TypeName } from '~/type'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { baseStats, levelBoost } from '~/utils/dexFactory'
import { BASE_CRIT_CHANCE } from '~/utils/implants'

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
 * @param level - Niveau de l'ennemi (le niveau « de la zone »).
 */
export function combatTempo(level: number): number {
  const ref = baseStats.defense
  const defenseAt = (lvl: number) => ref * levelBoost(Math.max(1, lvl))
  return (100 + defenseAt(level)) / (100 + defenseAt(1))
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
