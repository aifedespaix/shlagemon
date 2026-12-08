import type { TypeName } from '~/type'
import type { DexShlagemon } from '~/type/shlagemon'
import { getTypeMultiplier } from '~/utils/combat'

/** Issue d'un duel annoncée au joueur : avantage, neutre ou désavantage de types. */
export type MatchupKind = 'good' | 'even' | 'bad'

const GOOD_RATIO = 1.15
const BAD_RATIO = 1 / GOOD_RATIO

function typeIds(mon: DexShlagemon): TypeName[] {
  return mon.base.types.map(t => t.id) as TypeName[]
}

/**
 * Multiplicateur moyen de dégâts d'un attaquant sur un défenseur.
 * Le combat alterne les types de l'attaquant : on moyenne sur ses types,
 * et on multiplie les facteurs de chacun des types du défenseur.
 */
export function attackMultiplier(attacker: DexShlagemon, defender: DexShlagemon): number {
  const atk = typeIds(attacker)
  const def = typeIds(defender)
  if (!atk.length)
    return 1
  const sum = atk
    .map(a => def.reduce((acc, d) => acc * getTypeMultiplier(a, d).multiplier, 1))
    .reduce((acc, cur) => acc + cur, 0)
  return sum / atk.length
}

/** Rapport de force des types : > 1 si l'allié frappe plus fort qu'il ne subit. */
export function typeRatio(ally: DexShlagemon, foe: DexShlagemon): number {
  return attackMultiplier(ally, foe) / attackMultiplier(foe, ally)
}

export function matchupKind(ally: DexShlagemon, foe: DexShlagemon): MatchupKind {
  const ratio = typeRatio(ally, foe)
  if (ratio >= GOOD_RATIO)
    return 'good'
  if (ratio <= BAD_RATIO)
    return 'bad'
  return 'even'
}

/** Puissance brute : de quoi tenir et de quoi frapper. */
function power(mon: DexShlagemon): number {
  return Math.max(1, mon.hp) * Math.max(1, mon.attack)
}

/**
 * Note d'un duel (plus c'est haut, mieux c'est) : les types comptent le plus,
 * le niveau et les stats départagent.
 */
export function duelScore(ally: DexShlagemon, foe: DexShlagemon): number {
  const types = Math.log(typeRatio(ally, foe))
  const stats = Math.log(power(ally) / power(foe))
  return types * 1.5 + stats * 0.5
}

/**
 * Compose l'équipe : pour chaque rang, le meilleur Shlagémon encore libre.
 * Les adversaires les plus forts choisissent en premier.
 * Retourne les identifiants (null si plus personne de disponible).
 */
export function pickBestTeam(candidates: DexShlagemon[], foes: DexShlagemon[]): (string | null)[] {
  const free = [...candidates]
  const result: (string | null)[] = Array.from({ length: foes.length }).fill(null) as (string | null)[]
  const order = foes
    .map((foe, index) => ({ foe, index }))
    .sort((a, b) => power(b.foe) - power(a.foe))
  for (const { foe, index } of order) {
    let best = -1
    let bestScore = Number.NEGATIVE_INFINITY
    free.forEach((mon, i) => {
      const score = duelScore(mon, foe)
      if (score > bestScore) {
        bestScore = score
        best = i
      }
    })
    if (best === -1)
      continue
    result[index] = free[best].id
    free.splice(best, 1)
  }
  return result
}

/**
 * Candidats triés du plus au moins indiqué face à un adversaire
 * (avantage de types d'abord, puis niveau et stats). Ne modifie pas la liste reçue.
 */
export function sortByAdvantage(candidates: DexShlagemon[], foe: DexShlagemon): DexShlagemon[] {
  return [...candidates].sort((a, b) => duelScore(b, foe) - duelScore(a, foe))
}
