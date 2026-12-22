/**
 * Remplissage automatique du Multi-EXP : qui mettre dans la liste, et quel
 * principal peut le faire gagner. Fonctions pures.
 */
export type MultiExpGoal = 'low' | 'evo'

export interface PlanMon {
  id: string
  lvl: number
  /** Peut combattre comme principal (ni occupé, ni épuisé). */
  canLead: boolean
  /** Peut encore gagner de l'XP dans la liste (ni plafond, ni XP gelée ou bloquée). */
  canGain: boolean
  /** Niveaux restants avant une évolution qui apporte une nouvelle espèce, `null` sinon. */
  newEvolutionIn: number | null
}

export interface MultiExpPlan {
  principalId: string | null
  teamIds: string[]
}

/** Plus fort principal qui laisse un Shlagémon de niveau `floor` gagner de l'XP. */
export function pickCoach<T extends PlanMon>(mons: readonly T[], floor: number, gap: number, excluded: string): T | undefined {
  return mons
    .filter(m => m.id !== excluded && m.canLead && m.lvl > floor && m.lvl <= floor + gap)
    .sort((a, b) => b.lvl - a.lvl)[0]
}

/**
 * Remplit toutes les places avec ceux qui peuvent encore monter, les plus bas
 * niveaux d'abord. Pour faire évoluer, ceux qui ont une nouvelle évolution
 * passent devant et les autres complètent.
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
    ? m.newEvolutionIn ?? Number.MAX_SAFE_INTEGER
    : 0
  const candidates = mons
    .filter(m => m.canGain)
    .sort((a, b) => evolution(a) - evolution(b) || a.lvl - b.lvl)
  if (!keepPrincipal && principal) {
    // Le premier prioritaire qu'un principal peut faire monter décide du principal.
    for (const target of candidates) {
      if (target.id === principal.id)
        continue
      if (target.lvl >= principal.lvl - gap)
        break
      const coach = pickCoach(mons, target.lvl, gap, target.id)
      if (coach) {
        principal = coach
        break
      }
    }
  }
  const min = (principal?.lvl ?? 0) - gap
  return {
    principalId: principal?.id ?? null,
    teamIds: candidates
      .filter(m => m.id !== principal?.id && m.lvl >= min)
      .slice(0, slots)
      .map(m => m.id),
  }
}
