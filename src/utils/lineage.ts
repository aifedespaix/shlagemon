import type { BaseShlagemon } from '~/type'

/**
 * Lignée évolutive : toutes les espèces reliées entre elles par une évolution,
 * pré-évolutions et branches multiples comprises (par niveau comme par objet).
 * Ordre des membres : racines d'abord, puis parcours en largeur.
 */
export type LineageIndex = ReadonlyMap<string, readonly BaseShlagemon[]>

export interface LineageStatus {
  /** Espèces de la lignée (racine → dernières évolutions). */
  members: readonly BaseShlagemon[]
  /** Espèces de la lignée déjà possédées. */
  owned: readonly BaseShlagemon[]
  /** Espèces de la lignée pas encore possédées. */
  missing: readonly BaseShlagemon[]
  /** Vrai si l'espèce n'a ni évolution ni pré-évolution : rien à compléter. */
  single: boolean
  /** Vrai si toute la lignée est possédée (une espèce seule l'est par définition). */
  complete: boolean
  /** Vrai s'il manque au moins une évolution (successeur direct ou lointain) de cette espèce. */
  missingAfter: boolean
  /** Vrai s'il manque au moins une pré-évolution (prédécesseur direct ou lointain) de cette espèce. */
  missingBefore: boolean
}

function evolutionsOf(base: BaseShlagemon) {
  return base.evolutions ?? (base.evolution
    ? [base.evolution]
    : [])
}

/**
 * Construit l'index espèce → lignée à partir de la liste des espèces.
 * Les cibles d'évolution absentes de `all` sont ajoutées à la lignée.
 */
export function buildLineageIndex(all: readonly BaseShlagemon[]): LineageIndex {
  const nodes = new Map<string, BaseShlagemon>()
  const next = new Map<string, string[]>()
  const adjacent = new Map<string, Set<string>>()
  const hasParent = new Set<string>()

  const touch = (b: BaseShlagemon) => {
    if (!nodes.has(b.id)) {
      nodes.set(b.id, b)
      adjacent.set(b.id, new Set())
      next.set(b.id, [])
    }
  }
  for (const b of all)
    touch(b)
  for (const b of all) {
    for (const evo of evolutionsOf(b)) {
      touch(evo.base)
      next.get(b.id)!.push(evo.base.id)
      adjacent.get(b.id)!.add(evo.base.id)
      adjacent.get(evo.base.id)!.add(b.id)
      hasParent.add(evo.base.id)
    }
  }

  const index = new Map<string, readonly BaseShlagemon[]>()
  for (const id of nodes.keys()) {
    if (index.has(id))
      continue
    // Composante connexe (liens dans les deux sens).
    const component = new Set<string>()
    const stack = [id]
    while (stack.length) {
      const cur = stack.pop()!
      if (component.has(cur))
        continue
      component.add(cur)
      for (const n of adjacent.get(cur)!)
        stack.push(n)
    }
    // Tri racines → feuilles par parcours en largeur.
    const ordered: string[] = []
    const seen = new Set<string>()
    const queue = [...component].filter(c => !hasParent.has(c))
    for (const q of queue) seen.add(q)
    while (queue.length) {
      const cur = queue.shift()!
      ordered.push(cur)
      for (const n of next.get(cur)!) {
        if (!seen.has(n)) {
          seen.add(n)
          queue.push(n)
        }
      }
    }
    // Cycle éventuel (ne devrait pas exister) : on n'oublie personne.
    for (const c of component) {
      if (!seen.has(c))
        ordered.push(c)
    }
    const members = ordered.map(c => nodes.get(c)!)
    for (const c of component)
      index.set(c, members)
  }
  return index
}

/**
 * Où en est le joueur dans la lignée d'une espèce.
 *
 * @param baseId - Espèce dont on veut la lignée.
 * @param ownedIds - Identifiants des espèces présentes dans le Shlagédex.
 * @param index - Index des lignées.
 */
export function getLineageStatus(
  baseId: string,
  ownedIds: ReadonlySet<string>,
  index: LineageIndex,
): LineageStatus {
  const members = index.get(baseId) ?? []
  const owned = members.filter(m => ownedIds.has(m.id))
  const missing = members.filter(m => !ownedIds.has(m.id))
  // Descendants de l'espèce : ce qu'elle peut devenir ; ancêtres : ce qu'elle était.
  const byId = new Map(members.map(m => [m.id, m]))
  const descendantsOf = (id: string): Set<string> => {
    const out = new Set<string>()
    const stack = [id]
    while (stack.length) {
      const cur = byId.get(stack.pop()!)
      if (!cur)
        continue
      for (const evo of evolutionsOf(cur)) {
        if (!out.has(evo.base.id)) {
          out.add(evo.base.id)
          stack.push(evo.base.id)
        }
      }
    }
    return out
  }
  const after = descendantsOf(baseId)
  const missingAfter = missing.some(m => after.has(m.id))
  const missingBefore = missing.some(m => m.id !== baseId && descendantsOf(m.id).has(baseId))
  return {
    missingAfter,
    missingBefore,
    members,
    owned,
    missing,
    single: members.length <= 1,
    complete: missing.length === 0,
  }
}

/**
 * Espèces « découvertes » : possédées, déjà battues par un Shlagémon du joueur,
 * ou pré-évolutions d'une espèce possédée (on y est forcément passé).
 * Les évolutions d'une espèce possédée ne sont pas découvertes pour autant.
 */
export function knownSpeciesIds(
  all: readonly BaseShlagemon[],
  ownedIds: ReadonlySet<string>,
  defeatedIds: Iterable<string> = [],
): Set<string> {
  const parents = new Map<string, string[]>()
  for (const b of all) {
    for (const evo of evolutionsOf(b)) {
      const list = parents.get(evo.base.id) ?? []
      list.push(b.id)
      parents.set(evo.base.id, list)
    }
  }
  const known = new Set<string>(defeatedIds)
  const stack = [...ownedIds]
  while (stack.length) {
    const id = stack.pop()!
    if (known.has(id) && !ownedIds.has(id))
      continue
    known.add(id)
    for (const p of parents.get(id) ?? []) {
      if (!known.has(p))
        stack.push(p)
    }
  }
  return known
}
