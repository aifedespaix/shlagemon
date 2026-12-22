/**
 * Remplissage automatique du Multi-EXP : qui mettre dans la liste, et quel
 * principal peut le faire gagner. Fonctions pures.
 */
import type { BaseShlagemon } from '~/type'

export type MultiExpGoal = 'evo' | 'low' | 'high'

export interface PlanMon {
  id: string
  lvl: number
  /** Peut combattre comme principal (ni occupé, ni épuisé). */
  canLead: boolean
  /** Peut encore gagner de l'XP dans la liste (ni plafond, ni XP gelée ou bloquée). */
  canGain: boolean
  /** Niveaux restants avant une évolution qui apporte une nouvelle espèce, `null` sinon. */
  newEvolutionIn: number | null
  /** Sa prochaine évolution le fusionnerait dans une espèce déjà possédée. */
  wouldMerge?: boolean
}

export interface MultiExpPlan {
  principalId: string | null
  teamIds: string[]
}

/**
 * La prochaine évolution par niveau d'un Shlagémon : celle au palier le plus
 * bas, la première à se déclencher. `isNew` : l'espèce manque au Shlagédex.
 */
export function nextLevelEvolution(
  mon: { lvl: number, allowEvolution?: boolean, base: BaseShlagemon },
  ownedIds: ReadonlySet<string>,
): { remaining: number, isNew: boolean } | null {
  if (mon.allowEvolution === false)
    return null
  const next = (mon.base.evolutions ?? (mon.base.evolution
    ? [mon.base.evolution]
    : []))
    .filter(e => e.base.id !== mon.base.id && e.condition.type === 'lvl')
    .sort((a, b) => (a.condition.value as number) - (b.condition.value as number))[0]
  return next
    ? {
        remaining: Math.max(0, (next.condition.value as number) - mon.lvl),
        isNew: !ownedIds.has(next.base.id),
      }
    : null
}

/** Plus fort principal qui laisse un Shlagémon de niveau `floor` gagner de l'XP. */
export function pickCoach<T extends PlanMon>(mons: readonly T[], floor: number, gap: number, excluded: string): T | undefined {
  return mons
    .filter(m => m.id !== excluded && m.canLead && m.lvl > floor && m.lvl <= floor + gap)
    .sort((a, b) => b.lvl - a.lvl)[0]
}

/**
 * Remplit toutes les places avec ceux qui peuvent encore monter, les plus bas
 * niveaux d'abord (`high` : les plus hauts). Faire évoluer sert à compléter le
 * Shlagédex : seuls ceux dont l'évolution ajoute une espèce sont pris.
 */
export function planTeam(goal: MultiExpGoal, options: {
  mons: readonly PlanMon[]
  principalId: string | null
  slots: number
  gap: number
  keepPrincipal: boolean
}): MultiExpPlan {
  const { mons, slots, gap, keepPrincipal } = options
  let principal = mons.find(m => m.id === options.principalId)
  const evolution = (m: PlanMon) => goal === 'evo'
    ? m.newEvolutionIn!
    : 0
  const candidates = mons
    .filter(m => m.canGain && (goal !== 'evo' || m.newEvolutionIn !== null))
    .sort((a, b) => evolution(a) - evolution(b) || (goal === 'high'
      ? b.lvl - a.lvl
      : a.lvl - b.lvl))
  // Le principal prend toute l'XP : pour compléter, on évite celui qui fusionnerait.
  const coaches = goal === 'evo'
    ? mons.filter(m => !m.wouldMerge)
    : mons
  if (!keepPrincipal && principal) {
    // Le premier prioritaire qu'un principal peut faire monter décide du principal.
    for (const target of candidates) {
      if (target.id === principal.id)
        continue
      if (target.lvl >= principal.lvl - gap)
        break
      const coach = pickCoach(coaches, target.lvl, gap, target.id)
      if (coach) {
        principal = coach
        break
      }
    }
  }
  const teamFor = (lead: PlanMon | undefined) => {
    const min = (lead?.lvl ?? 0) - gap
    return candidates
      .filter(m => m.id !== lead?.id && m.lvl >= min)
      .slice(0, slots)
  }
  let team = teamFor(principal)
  // Des places restent vides : un principal un peu plus bas en fait entrer d'autres.
  if (!keepPrincipal && principal && team.length < slots) {
    const min = principal.lvl - gap
    const floors = candidates
      .filter(m => m.lvl < min)
      .sort((a, b) => b.lvl - a.lvl)
      .slice(0, slots - team.length)
      .reverse()
    for (const floor of floors) {
      const coach = pickCoach(coaches, floor.lvl, gap, floor.id)
      if (coach && teamFor(coach).length > team.length) {
        principal = coach
        team = teamFor(coach)
        break
      }
    }
  }
  return {
    principalId: principal?.id ?? null,
    teamIds: team.map(m => m.id),
  }
}
