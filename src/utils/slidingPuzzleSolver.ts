/**
 * Solveur du taquin, pour le guide du mini-jeu.
 *
 * Il cherche d'abord la solution la plus courte (IDA*). Si le plateau 4×4 est trop mélangé pour
 * la trouver vite, il range les bords un à un jusqu'au carré 3×3 : plus long, mais il termine
 * toujours.
 *
 * Une solution est la suite des cases à pousser dans le trou, l'une après l'autre.
 */

/** Nombre de positions explorées avant d'abandonner la recherche du plus court chemin. */
const SEARCH_BUDGET = 150_000

function neighbours(n: number): number[][] {
  return Array.from({ length: n * n }, (_, i) => {
    const r = Math.floor(i / n)
    const c = i % n
    return [
      r > 0
        ? i - n
        : -1,
      r < n - 1
        ? i + n
        : -1,
      c > 0
        ? i - 1
        : -1,
      c < n - 1
        ? i + 1
        : -1,
    ].filter(x => x >= 0)
  })
}

/** Distance de Manhattan, plus 2 coups par paire de tuiles à croiser sur leur ligne ou colonne. */
function estimate(tiles: number[], n: number): number {
  const hole = n * n - 1
  let total = 0
  for (let pos = 0; pos < tiles.length; pos++) {
    const id = tiles[pos]
    if (id === hole)
      continue
    total += Math.abs(Math.floor(id / n) - Math.floor(pos / n)) + Math.abs((id % n) - (pos % n))
  }
  for (let line = 0; line < n; line++) {
    let rowMax = -1
    let colMax = -1
    for (let k = 0; k < n; k++) {
      const inRow = tiles[line * n + k]
      if (inRow !== hole && Math.floor(inRow / n) === line) {
        if (inRow < rowMax)
          total += 2
        else
          rowMax = inRow
      }
      const inCol = tiles[k * n + line]
      if (inCol !== hole && inCol % n === line) {
        if (inCol < colMax)
          total += 2
        else
          colMax = inCol
      }
    }
  }
  return total
}

/** Solution la plus courte, ou `null` si elle demande plus de `budget` positions. */
function shortest(start: number[], n: number, budget: number): number[] | null {
  const tiles = start.slice()
  const around = neighbours(n)
  const path: number[] = []
  let explored = 0
  let bound = estimate(tiles, n)

  // Renvoie -1 si résolu, sinon le plus petit total qui a dépassé la borne.
  function search(empty: number, previous: number, depth: number): number {
    const h = estimate(tiles, n)
    if (h === 0)
      return -1
    if (depth + h > bound)
      return depth + h
    if (++explored > budget)
      return Infinity
    let next = Infinity
    for (const idx of around[empty]) {
      if (idx === previous)
        continue
      const moved = tiles[idx]
      tiles[idx] = tiles[empty]
      tiles[empty] = moved
      path.push(idx)
      const result = search(idx, empty, depth + 1)
      if (result === -1)
        return -1
      path.pop()
      tiles[empty] = tiles[idx]
      tiles[idx] = moved
      next = Math.min(next, result)
    }
    return next
  }

  const empty = tiles.indexOf(n * n - 1)
  while (true) {
    const result = search(empty, -1, 0)
    if (result === -1)
      return path
    if (result === Infinity || explored > budget)
      return null
    bound = result
  }
}

/**
 * Range les tuiles `targets` à leur place sans toucher aux cases verrouillées, par parcours en
 * largeur sur les seules positions du trou et de ces tuiles.
 */
function place(tiles: number[], n: number, targets: number[], locked: Set<number>): number[] {
  const around = neighbours(n)
  const size = n * n
  const encode = (positions: number[]) => positions.reduce((key, p) => key * size + p, 0)
  const start = [
    tiles.indexOf(size - 1),
    ...targets.map(id => tiles.indexOf(id)),
  ]
  const queue: number[][] = [start]
  const from = new Map<number, { key: number, move: number } | null>([
    [
      encode(start),
      null,
    ],
  ])
  for (let head = 0; head < queue.length; head++) {
    const state = queue[head]
    if (targets.every((id, i) => state[i + 1] === id)) {
      const moves: number[] = []
      for (let step = from.get(encode(state)); step; step = from.get(step.key))
        moves.push(step.move)
      return moves.reverse()
    }
    const empty = state[0]
    for (const idx of around[empty]) {
      if (locked.has(idx))
        continue
      const next = state.map((p, i) => i === 0
        ? idx
        : p === idx
          ? empty
          : p)
      const key = encode(next)
      if (from.has(key))
        continue
      from.set(key, {
        key: encode(state),
        move: idx,
      })
      queue.push(next)
    }
  }
  return []
}

/** Méthode du joueur patient : rangée du haut, colonne de gauche, puis le carré 3×3 restant. */
function byStages(start: number[], n: number): number[] {
  const tiles = start.slice()
  const solution: number[] = []
  const locked = new Set<number>()

  function apply(moves: number[]) {
    for (const idx of moves) {
      const empty = tiles.indexOf(n * n - 1)
      ;[tiles[empty], tiles[idx]] = [tiles[idx], tiles[empty]]
      solution.push(idx)
    }
  }

  for (let edge = 0; n - edge > 3; edge++) {
    const row = Array.from({ length: n - edge }, (_, k) => edge * n + edge + k)
    const column = Array.from({ length: n - edge - 1 }, (_, k) => (edge + 1 + k) * n + edge)
    for (const line of [row, column]) {
      // Les deux dernières tuiles d'une ligne se rangent ensemble, sinon elles se bloquent.
      const groups = [
        ...line.slice(0, -2).map(id => [id]),
        line.slice(-2),
      ]
      for (const group of groups) {
        apply(place(tiles, n, group, locked))
        group.forEach(id => locked.add(id))
      }
    }
  }

  // Le carré restant est un taquin 3×3, résolu au plus court.
  const offset = n - 3
  const cells = Array.from({ length: 9 }, (_, i) => (offset + Math.floor(i / 3)) * n + offset + (i % 3))
  const square = cells.map(cell => cells.indexOf(tiles[cell]))
  apply((shortest(square, 3, Infinity) ?? []).map(i => cells[i]))
  return solution
}

export function solveSlidingPuzzle(tiles: number[], n: number, budget = SEARCH_BUDGET): number[] {
  return shortest(tiles, n, n <= 3
    ? Infinity
    : budget) ?? byStages(tiles, n)
}
