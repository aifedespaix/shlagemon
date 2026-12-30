/**
 * Rules of the "Démineur de bouses", the cybercafé's minesweeper: a grid
 * hides cow pats, every cell shows how many touch it, and the player wins
 * once every safe cell is open. The first cell opened is never a pat, nor
 * are its neighbours, so a game always starts on an open area.
 */

/** Difficulty levels of the minesweeper. */
export const MINES_LEVELS = ['easy', 'medium', 'hard'] as const
export type MinesLevel = typeof MINES_LEVELS[number]

/** Size of the grid and number of pats of each level. */
export const MINES_CONFIG: Record<MinesLevel, { readonly cols: number, readonly rows: number, readonly mines: number }> = {
  easy: { cols: 9, rows: 9, mines: 10 },
  medium: { cols: 12, rows: 12, mines: 24 },
  hard: { cols: 16, rows: 16, mines: 40 },
}

/** Level of the loot box scale (1 to 3) of a minesweeper level. */
export function minesLevelNumber(level: MinesLevel): 1 | 2 | 3 {
  return (MINES_LEVELS.indexOf(level) + 1) as 1 | 2 | 3
}

export interface MinesCell {
  readonly mine: boolean
  /** Pats around the cell. */
  readonly around: number
  open: boolean
  flag: boolean
}

export type MinesStatus = 'ready' | 'playing' | 'won' | 'lost'

export interface MinesBoard {
  readonly cols: number
  readonly rows: number
  readonly mines: number
  /** Cells row by row; empty until the first cell is opened. */
  cells: MinesCell[]
  status: MinesStatus
  /** Cell of the pat that ended the game. */
  exploded: number | null
}

/** A new board, mines placed at the first click. */
export function createBoard(level: MinesLevel): MinesBoard {
  const { cols, rows, mines } = MINES_CONFIG[level]
  return {
    cols,
    rows,
    mines,
    cells: [],
    status: 'ready',
    exploded: null,
  }
}

/** Indexes of the cells around a cell. */
export function neighbours(board: Pick<MinesBoard, 'cols' | 'rows'>, index: number): number[] {
  const x = index % board.cols
  const y = Math.floor(index / board.cols)
  const out: number[] = []
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx
      const ny = y + dy
      if ((dx || dy) && nx >= 0 && ny >= 0 && nx < board.cols && ny < board.rows)
        out.push(ny * board.cols + nx)
    }
  }
  return out
}

/**
 * Place the pats away from the first cell opened and its neighbours.
 *
 * @param board - Board to fill.
 * @param first - Cell opened first.
 * @param random - Source of randomness in [0, 1), for tests.
 */
export function layMines(board: MinesBoard, first: number, random: () => number = Math.random): void {
  const size = board.cols * board.rows
  const safe = new Set([
    first,
    ...neighbours(board, first),
  ])
  const spots = Array.from({ length: size }, (_, i) => i).filter(i => !safe.has(i))
  // Partial Fisher-Yates: the first `mines` spots are the pats.
  const count = Math.min(board.mines, spots.length)
  for (let i = 0; i < count; i++) {
    const j = i + Math.floor(random() * (spots.length - i))
    ;[spots[i], spots[j]] = [spots[j], spots[i]]
  }
  const mines = new Set(spots.slice(0, count))
  board.cells = Array.from({ length: size }, (_, i) => ({
    mine: mines.has(i),
    around: neighbours(board, i).filter(n => mines.has(n)).length,
    open: false,
    flag: false,
  }))
}

function checkWin(board: MinesBoard) {
  if (board.cells.every(c => c.mine || c.open)) {
    board.status = 'won'
    for (const cell of board.cells) {
      if (cell.mine)
        cell.flag = true
    }
  }
}

/**
 * Open a cell. A cell with no pat around opens its neighbours too.
 *
 * @returns Whether anything changed.
 */
export function reveal(board: MinesBoard, index: number, random?: () => number): boolean {
  if (board.status === 'won' || board.status === 'lost')
    return false
  if (board.status === 'ready') {
    layMines(board, index, random)
    board.status = 'playing'
  }
  const cell = board.cells[index]
  if (!cell || cell.open || cell.flag)
    return false
  if (cell.mine) {
    cell.open = true
    board.status = 'lost'
    board.exploded = index
    for (const c of board.cells) {
      if (c.mine)
        c.open = true
    }
    return true
  }
  const queue = [index]
  while (queue.length) {
    const current = queue.pop()!
    const c = board.cells[current]
    if (c.open || c.flag)
      continue
    c.open = true
    if (c.around === 0)
      queue.push(...neighbours(board, current).filter(n => !board.cells[n].open))
  }
  checkWin(board)
  return true
}

/** Put or take off a flag on a closed cell. */
export function toggleFlag(board: MinesBoard, index: number): boolean {
  if (board.status !== 'playing')
    return false
  const cell = board.cells[index]
  if (!cell || cell.open)
    return false
  cell.flag = !cell.flag
  return true
}

/**
 * Open every unflagged neighbour of an open number once enough flags
 * surround it.
 */
export function chord(board: MinesBoard, index: number): boolean {
  if (board.status !== 'playing')
    return false
  const cell = board.cells[index]
  if (!cell?.open || !cell.around)
    return false
  const around = neighbours(board, index)
  if (around.filter(n => board.cells[n].flag).length !== cell.around)
    return false
  let changed = false
  for (const n of around) {
    if (!board.cells[n].flag && !board.cells[n].open)
      changed = reveal(board, n) || changed
  }
  return changed
}

/** What a gesture asks of a cell: dig it up, or flag it. */
export type MinesAction = 'open' | 'flag'

/**
 * Apply a gesture to a cell. An open number opens its neighbours whatever the
 * gesture, and the first gesture of a game always digs, since there is nothing
 * to flag yet.
 *
 * @returns What was done, or `null` if nothing changed.
 */
export function play(board: MinesBoard, index: number, action: MinesAction, random?: () => number): MinesAction | null {
  if (board.cells[index]?.open) {
    return chord(board, index)
      ? 'open'
      : null
  }
  if (action === 'flag' && board.status !== 'ready') {
    return toggleFlag(board, index)
      ? 'flag'
      : null
  }
  return reveal(board, index, random)
    ? 'open'
    : null
}

/** Pats left to find, according to the flags placed. */
export function minesLeft(board: MinesBoard): number {
  return board.mines - board.cells.filter(c => c.flag).length
}
