import type { TypeName } from '~/type'
import type { DexShlagemon } from '~/type/shlagemon'
import { averageHit } from '~/utils/battleDifficulty'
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

/** Écart de niveau maximal toléré en arène : en dessous de `niveau cible - 5`, un Shlagémon est refusé. */
export const MAX_ARENA_LEVEL_GAP = 5

/** Niveau minimum pour affronter cette cible. */
export function minLevelFor(foe: DexShlagemon): number {
  return Math.max(1, foe.lvl - MAX_ARENA_LEVEL_GAP)
}

/** Vrai si l'allié est trop faible pour être aligné face à cette cible (niveau réel, Défi compris). */
export function isLevelTooLow(ally: DexShlagemon, foe: DexShlagemon): boolean {
  return ally.lvl < minLevelFor(foe)
}

/** Dégâts moyens d'un coup de `attacker` sur `defender` (types alternés, défense comprise). */
function hit(attacker: DexShlagemon, defender: DexShlagemon): number {
  return averageHit({
    attack: Math.max(1, attacker.attack),
    attackerTypes: typeIds(attacker),
    defenderTypes: typeIds(defender),
    defense: Math.max(0, defender.defense ?? 0),
  })
}

/** Borne de la note d'un duel : un seul duel écrasant ne doit pas peser plus que tous les autres. */
const SCORE_CAP = 4

/**
 * Note d'un duel (plus c'est haut, mieux c'est) : logarithme du rapport entre le temps
 * que l'allié tient debout et le temps qu'il met à abattre l'adversaire, avec le même
 * modèle de dégâts que le combat (types alternés, défense, PV). 0 = duel équilibré.
 */
export function duelScore(ally: DexShlagemon, foe: DexShlagemon): number {
  const timeToKill = Math.max(1, foe.hp) / hit(ally, foe)
  const timeToDie = Math.max(1, ally.hp) / hit(foe, ally)
  const score = Math.log(timeToDie / timeToKill)
  return Math.max(-SCORE_CAP, Math.min(SCORE_CAP, score))
}

/** Candidats autorisés face à une cible (niveau suffisant). */
export function eligibleFor(candidates: DexShlagemon[], foe: DexShlagemon): DexShlagemon[] {
  return candidates.filter(mon => !isLevelTooLow(mon, foe))
}

const FORBIDDEN = 1e6
const EMPTY = 1e3

/** Affectation de coût minimal (Hongrois) : `cost[ligne][colonne]`, lignes <= colonnes. Retourne la colonne de chaque ligne. */
function assign(cost: number[][]): number[] {
  const n = cost.length
  const m = cost[0]?.length ?? 0
  const u = Array.from<number>({ length: n + 1 }).fill(0)
  const v = Array.from<number>({ length: m + 1 }).fill(0)
  const p = Array.from<number>({ length: m + 1 }).fill(0)
  const way = Array.from<number>({ length: m + 1 }).fill(0)
  for (let i = 1; i <= n; i++) {
    p[0] = i
    let j0 = 0
    const minv = Array.from<number>({ length: m + 1 }).fill(Number.POSITIVE_INFINITY)
    const used = Array.from<boolean>({ length: m + 1 }).fill(false)
    do {
      used[j0] = true
      const i0 = p[j0]
      let delta = Number.POSITIVE_INFINITY
      let j1 = 0
      for (let j = 1; j <= m; j++) {
        if (used[j])
          continue
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j]
        if (cur < minv[j]) {
          minv[j] = cur
          way[j] = j0
        }
        if (minv[j] < delta) {
          delta = minv[j]
          j1 = j
        }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) {
          u[p[j]] += delta
          v[j] -= delta
        }
        else {
          minv[j] -= delta
        }
      }
      j0 = j1
    } while (p[j0] !== 0)
    do {
      const j1 = way[j0]
      p[j0] = p[j1]
      j0 = j1
    } while (j0)
  }
  const result = Array.from<number>({ length: n }).fill(-1)
  for (let j = 1; j <= m; j++) {
    if (p[j])
      result[p[j] - 1] = j - 1
  }
  return result
}

/**
 * Compose la meilleure équipe : l'affectation qui maximise la somme des notes de duel,
 * sans doublon et sans jamais aligner un Shlagémon trop faible pour sa cible.
 * Retourne les identifiants par rang (null si personne de valide pour ce duel).
 * `score` note un duel (plus c'est haut, mieux c'est) : par défaut le modèle types/stats.
 */
export function pickBestTeam(
  candidates: DexShlagemon[],
  foes: DexShlagemon[],
  score: (ally: DexShlagemon, foe: DexShlagemon) => number = duelScore,
): (string | null)[] {
  if (!foes.length)
    return []
  // Ordre stable : niveau décroissant puis identifiant, pour départager les égalités.
  const pool = [...candidates].sort((a, b) => b.lvl - a.lvl || a.id.localeCompare(b.id))
  const cost = foes.map(foe => [
    ...pool.map(mon => isLevelTooLow(mon, foe)
      ? FORBIDDEN
      : -score(mon, foe)),
    // Colonnes « vide » : une cible reste sans allié plutôt que d'en recevoir un interdit.
    ...foes.map(() => EMPTY),
  ])
  const columns = assign(cost)
  return columns.map((col, i) => col >= 0 && col < pool.length && cost[i][col] < FORBIDDEN
    ? pool[col].id
    : null)
}

/**
 * Candidats triés du plus au moins indiqué face à un adversaire : les valides d'abord
 * (par note de duel, puis niveau), les trop faibles à la fin. Ne modifie pas la liste reçue.
 */
export function sortByAdvantage(
  candidates: DexShlagemon[],
  foe: DexShlagemon,
  score: (ally: DexShlagemon, foe: DexShlagemon) => number = duelScore,
): DexShlagemon[] {
  return [...candidates].sort((a, b) =>
    Number(isLevelTooLow(a, foe)) - Number(isLevelTooLow(b, foe))
    || score(b, foe) - score(a, foe)
    || b.lvl - a.lvl
    || a.id.localeCompare(b.id))
}
