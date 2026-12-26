import type { Ref } from 'vue'
import { computed, isRef, ref } from 'vue'
import { allShlagemons } from '~/data/shlagemons'
import { useAudioStore } from '~/stores/audio'
import { solveSlidingPuzzle } from '~/utils/slidingPuzzleSolver'

export interface SlidingPuzzle {
  tiles: number[]
  emptyIndex: number
  image: string
  size: number
}

export type PuzzleDirection = 'up' | 'down' | 'left' | 'right'

export interface SlidingHint {
  /** Case de la tuile à pousser. */
  index: number
  /** Sens dans lequel elle glisse. */
  direction: PuzzleDirection
  /** Coups restants en suivant le guide, celui-ci compris. */
  remaining: number
}

export function useSlidingPuzzle(size: number | Ref<number>) {
  const sizeRef = isRef(size)
    ? size
    : ref(size)
  const tiles = ref<number[]>([])
  const emptyIndex = ref(0)
  const image = ref('')
  const solved = ref(false)
  const audio = useAudioStore()
  const shuffling = ref(false)
  const moves = ref(0)
  // Le guide garde sa solution : tant que le plateau reste dessus, il la suit sans recalculer,
  // ce qui garantit qu'en lui obéissant on finit toujours l'image.
  let plan = new Map<string, { path: number[], step: number }>()

  function init() {
    tiles.value = Array.from({ length: sizeRef.value * sizeRef.value }, (_, i) => i)
    emptyIndex.value = sizeRef.value * sizeRef.value - 1
    solved.value = true
  }

  function validDirections(): PuzzleDirection[] {
    const r = Math.floor(emptyIndex.value / sizeRef.value)
    const c = emptyIndex.value % sizeRef.value
    const dirs: PuzzleDirection[] = []
    if (r < sizeRef.value - 1)
      dirs.push('up')
    if (r > 0)
      dirs.push('down')
    if (c < sizeRef.value - 1)
      dirs.push('left')
    if (c > 0)
      dirs.push('right')
    return dirs
  }

  async function shuffleBoard(count = 50, delay = 50) {
    shuffling.value = true
    solved.value = false
    const opposites: Record<PuzzleDirection, PuzzleDirection> = {
      up: 'down',
      down: 'up',
      left: 'right',
      right: 'left',
    }
    let lastDir: PuzzleDirection | null = null
    for (let i = 0; i < count; i++) {
      const dirs = validDirections().filter(d => opposites[d] !== lastDir)
      const dir = dirs[Math.floor(Math.random() * dirs.length)]
      move(dir)
      lastDir = dir
      await new Promise(r => setTimeout(r, delay))
    }
    // Le hasard peut ramener l'image en place : on remélange alors un peu.
    if (solved.value && count > 0)
      return shuffleBoard(count, delay)
    shuffling.value = false
    moves.value = 0
  }

  function reset() {
    plan = new Map()
    moves.value = 0
    const mon = allShlagemons[Math.floor(Math.random() * allShlagemons.length)]
    image.value = `/shlagemons/${mon.id}/${mon.id}.webp`
    init()
  }

  function swap(idx: number, silent = false) {
    [tiles.value[idx], tiles.value[emptyIndex.value]]
      = [tiles.value[emptyIndex.value], tiles.value[idx]]
    emptyIndex.value = idx
    solved.value = tiles.value.every((v, i) => v === i)
    if (!silent) {
      audio.playSfx('mini-game-taquin-move')
      if (!shuffling.value)
        moves.value++
    }
  }

  function move(dir: PuzzleDirection) {
    const r = Math.floor(emptyIndex.value / sizeRef.value)
    const c = emptyIndex.value % sizeRef.value
    let r2 = r
    let c2 = c
    if (dir === 'up')
      r2++
    else if (dir === 'down')
      r2--
    else if (dir === 'left')
      c2++
    else if (dir === 'right')
      c2--
    if (r2 < 0 || r2 >= sizeRef.value || c2 < 0 || c2 >= sizeRef.value)
      return
    const idx = r2 * sizeRef.value + c2
    swap(idx)
  }

  /** Glisse la tuile touchée, et toutes celles qui la séparent du trou si elles sont alignées. */
  function moveTile(idx: number) {
    const n = sizeRef.value
    const r = Math.floor(idx / n)
    const c = idx % n
    const r0 = Math.floor(emptyIndex.value / n)
    const c0 = emptyIndex.value % n
    if (idx === emptyIndex.value || (r !== r0 && c !== c0))
      return false
    const step = r === r0
      ? (c > c0
          ? 1
          : -1)
      : (r > r0
          ? n
          : -n)
    const path: number[] = []
    for (let i = emptyIndex.value + step; ; i += step) {
      path.push(i)
      if (i === idx)
        break
    }
    path.forEach((i, k) => swap(i, k > 0))
    return true
  }

  function computePlan(board: number[]) {
    const n = sizeRef.value
    const path = solveSlidingPuzzle(board, n)
    const state = board.slice()
    let empty = state.indexOf(n * n - 1)
    plan = new Map()
    path.forEach((idx, step) => {
      plan.set(state.join(), { path, step })
      ;[state[empty], state[idx]] = [state[idx], state[empty]]
      empty = idx
    })
  }

  /** Prochain coup du guide, ou `null` si l'image est reconstituée. */
  function hint(): SlidingHint | null {
    const n = sizeRef.value
    const board = tiles.value.slice()
    if (board.every((v, i) => v === i))
      return null
    if (!plan.has(board.join()))
      computePlan(board)
    const entry = plan.get(board.join())
    if (!entry)
      return null
    const { path, step } = entry
    // Les pas alignés dans le même sens se font en une seule poussée : on les regroupe.
    const empty = emptyIndex.value
    const delta = path[step] - empty
    const at = (k: number) => path[k] - (k === step
      ? empty
      : path[k - 1])
    let end = step
    let remaining = 1
    while (end + 1 < path.length && at(end + 1) === delta)
      end++
    for (let k = end + 1; k < path.length; k++) {
      if (k === end + 1 || at(k) !== at(k - 1))
        remaining++
    }
    const direction: PuzzleDirection = delta === 1
      ? 'left'
      : delta === -1
        ? 'right'
        : delta === n
          ? 'up'
          : 'down'
    return { index: path[end], direction, remaining }
  }

  const board = computed(() => tiles.value.map((t, i) => ({ id: t, index: i })))

  reset()

  return {
    tiles,
    board,
    emptyIndex,
    image,
    solved,
    size: sizeRef,
    shuffling,
    moves,
    hint,
    move,
    moveTile,
    reset,
    shuffleBoard,
  }
}
