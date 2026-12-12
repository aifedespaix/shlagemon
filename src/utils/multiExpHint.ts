import type { BaseShlagemon, ShlagemonEvolution } from '~/type'
import type { LineageStatus } from '~/utils/lineage'

/**
 * Infos de décision du Multi-EXP : pour chaque membre, ce qu'il reste à
 * compléter dans sa lignée et ce que lui rapporterait son évolution.
 */
export type EvolutionHintState = 'new' | 'owned'

export interface EvolutionHint {
  /**
   * `new` : une évolution n'est pas encore possédée, elle complète le Shlagédex.
   * `owned` : toutes les évolutions sont déjà possédées, évoluer n'apporte rien.
   */
  state: EvolutionHintState
  kind: 'lvl' | 'item'
  /** Niveau d'évolution (kind `lvl`). */
  target: number | null
  /** Niveaux restants avant l'évolution (kind `lvl`, 0 si prêt). */
  remaining: number
  /** Évolution possible dès maintenant par le niveau. */
  ready: boolean
  /** L'évolution est désactivée sur ce Shlagémon (case « autoriser l'évolution »). */
  blocked: boolean
  /** Espèces visées. */
  targets: readonly BaseShlagemon[]
}

export interface MultiExpHint {
  /** Espèces de la lignée pas encore possédées. */
  missing: number
  /** Lignée à plusieurs espèces et toutes possédées. */
  complete: boolean
  /** Espèce sans évolution ni pré-évolution. */
  single: boolean
  /** Évolution à venir, `null` si l'espèce n'évolue plus. */
  evolution: EvolutionHint | null
}

interface MonLike {
  lvl: number
  allowEvolution?: boolean
  base: BaseShlagemon
}

function evolutionsOf(base: BaseShlagemon): ShlagemonEvolution[] {
  return base.evolutions ?? (base.evolution
    ? [base.evolution]
    : [])
}

/**
 * Calcule les infos d'un membre du Multi-EXP.
 *
 * Le niveau d'évolution pris en compte est le plus proche des évolutions par
 * niveau ; à défaut, l'évolution se fait par objet.
 *
 * @param mon - Shlagémon possédé.
 * @param ownedIds - Espèces présentes dans le Shlagédex.
 * @param status - État de la lignée de l'espèce.
 */
export function getMultiExpHint(
  mon: MonLike,
  ownedIds: ReadonlySet<string>,
  status: Pick<LineageStatus, 'missing' | 'complete' | 'single'>,
): MultiExpHint {
  const evolutions = evolutionsOf(mon.base).filter(e => e.base.id !== mon.base.id)
  let evolution: EvolutionHint | null = null
  if (evolutions.length) {
    const levelled = evolutions
      .filter(e => e.condition.type === 'lvl')
      .sort((a, b) => (a.condition.value as number) - (b.condition.value as number))
    const main = levelled[0] ?? evolutions[0]
    const kind = main.condition.type === 'lvl'
      ? 'lvl'
      : 'item'
    const target = kind === 'lvl'
      ? main.condition.value as number
      : null
    const targets = evolutions.map(e => e.base)
    evolution = {
      state: targets.some(b => !ownedIds.has(b.id))
        ? 'new'
        : 'owned',
      kind,
      target,
      remaining: target === null
        ? 0
        : Math.max(0, target - mon.lvl),
      ready: target !== null && mon.lvl >= target,
      blocked: mon.allowEvolution === false,
      targets,
    }
  }
  return {
    missing: status.missing.length,
    complete: !status.single && status.complete,
    single: status.single,
    evolution,
  }
}

/**
 * Ordre « à décider d'abord » : évolutions par niveau les plus proches en tête
 * (nouvelles espèces avant les doublons), puis évolutions par objet, puis le reste.
 */
export function multiExpHintRank(hint: MultiExpHint): number {
  const evo = hint.evolution
  if (!evo)
    return 1_000_000
  const base = evo.state === 'new'
    ? 0
    : 10_000
  return base + (evo.kind === 'lvl'
    ? evo.remaining
    : 5_000)
}
