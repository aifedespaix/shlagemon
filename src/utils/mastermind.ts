export type MindFeedback = 'green' | 'yellow' | 'gray'

/**
 * Évalue une proposition de ShlagMind : vert = bon Shlagémon à la bonne place,
 * jaune = présent mais ailleurs, gris = absent (les doublons sont comptés une seule fois).
 */
export function scoreGuess(guess: readonly string[], solution: readonly string[]): MindFeedback[] {
  const res: MindFeedback[] = []
  const sol = solution.slice()
  const g = guess.slice()
  for (let i = 0; i < g.length; i++) {
    if (g[i] === sol[i]) {
      res[i] = 'green'
      sol[i] = ''
      g[i] = ''
    }
  }
  for (let i = 0; i < g.length; i++) {
    if (res[i])
      continue
    const idx = sol.indexOf(g[i])
    if (idx > -1) {
      res[i] = 'yellow'
      sol[idx] = ''
    }
    else {
      res[i] = 'gray'
    }
  }
  return res
}

/**
 * Place `id` dans la case `to` d'une proposition. Un Shlagémon n'apparaît qu'une fois :
 * s'il est déjà posé ailleurs il est déplacé, et si `from` est donné (glisser d'une case
 * à une autre) les deux cases s'échangent.
 */
export function placeInGuess(guess: readonly (string | null)[], to: number, id: string, from?: number): (string | null)[] {
  const next = guess.slice()
  const previous = next[to]
  const existing = next.indexOf(id)
  if (existing !== -1) {
    next[existing] = from !== undefined && from === existing
      ? previous
      : null
  }
  next[to] = id
  return next
}

/** Index de la première case vide, ou -1. */
export function firstEmpty(guess: readonly (string | null)[]): number {
  return guess.findIndex(v => !v)
}
