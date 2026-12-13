<script setup lang="ts">
import { useAudioStore } from '~/stores/audio'

type Mark = null | 'player' | 'ai'

const emit = defineEmits(['win', 'lose'])
const audio = useAudioStore()
const { t } = useI18n()

/** Délai (ms) avant l'envoi du résultat, pour laisser voir le trait de victoire. */
const RESULT_DELAY_MS = 1300
const DRAW_DELAY_MS = 900

function emptyBoard(): Mark[] {
  return Array.from({ length: SIZE * SIZE }).fill(null) as Mark[]
}

const board = ref<Mark[]>(emptyBoard())
const turn = ref<'player' | 'ai'>('player')
const finished = ref(false)
const winningCells = ref<number[]>([])
const winner = ref<'player' | 'ai' | null>(null)
const draw = ref(false)
const lastMove = ref<number | null>(null)
const announce = ref('')

const timers = new Set<ReturnType<typeof setTimeout>>()
function later(fn: () => void, ms: number) {
  const id = setTimeout(() => {
    timers.delete(id)
    fn()
  }, ms)
  timers.add(id)
}
onBeforeUnmount(() => {
  timers.forEach(clearTimeout)
  timers.clear()
})

function isCenterCell(i: number) {
  return CENTER_CELLS.includes(i)
}

function centerFull() {
  return board.value.every(Boolean)
}

function check(player: 'player' | 'ai') {
  return combos.some(c => c.every(i => board.value[i] === player))
}

function pos(i: number) {
  return {
    row: Math.floor(i / SIZE),
    col: i % SIZE,
  }
}

function end(win: boolean, isDraw = false) {
  finished.value = true
  if (isDraw) {
    draw.value = true
    announce.value = t('components.minigame.TicTacToe.draw')
    later(() => emit('lose'), DRAW_DELAY_MS)
    return
  }
  const player = win ? 'player' : 'ai'
  winner.value = player
  const combo = combos.find(c => c.every(i => board.value[i] === player))
  winningCells.value = combo ?? []
  announce.value = t(win ? 'components.minigame.TicTacToe.won' : 'components.minigame.TicTacToe.lost')
  later(() => emit(win ? 'win' : 'lose'), RESULT_DELAY_MS)
}

function aiMove() {
  const possible = CENTER_CELLS.filter(i => !board.value[i])
  if (!possible.length)
    return end(false, true)
  const idx = findBestMove(board.value)
  board.value[idx] = 'ai'
  lastMove.value = idx
  audio.playSfx('mini-game-tictactoe-ai')
  const { row, col } = pos(idx)
  announce.value = t('components.minigame.TicTacToe.aiPlayed', { row, col })
  if (check('ai'))
    return end(false)
  if (centerFull())
    return end(false, true)
  turn.value = 'player'
}

/**
 * Pose un pion. Toute case libre de la grille 5×5 est acceptée : seules les
 * 9 du milieu sont visibles et atteignables au clavier, la couronne extérieure
 * reste un passage secret, volontairement discret.
 */
function play(i: number) {
  if (finished.value || turn.value !== 'player' || board.value[i])
    return
  board.value[i] = 'player'
  lastMove.value = i
  audio.playSfx('mini-game-tictactoe-player')
  // Ne jamais annoncer la position d'un coup hors grille visible.
  announce.value = t('components.minigame.TicTacToe.played')
  if (check('player'))
    return end(true)
  if (centerFull())
    return end(false, true)
  turn.value = 'ai'
  later(aiMove, 450 + Math.random() * 900)
}

function stateLabel(i: number) {
  if (board.value[i] === 'player')
    return t('components.minigame.TicTacToe.mine')
  if (board.value[i] === 'ai')
    return t('components.minigame.TicTacToe.theirs')
  return t('components.minigame.TicTacToe.empty')
}

function cellLabel(i: number) {
  const { row, col } = pos(i)
  return t('components.minigame.TicTacToe.cell', {
    row,
    col,
    state: stateLabel(i),
  })
}

/** Bordures en « # » entre les cases de la grille visible. */
function lineClasses(i: number) {
  const { row, col } = pos(i)
  return [
    col < 3
      ? 'border-r-2'
      : '',
    row < 3
      ? 'border-b-2'
      : '',
  ]
}

const grid = ref<HTMLElement | null>(null)
function onKeydown(e: KeyboardEvent) {
  const d = ({
    ArrowUp: -SIZE,
    ArrowDown: SIZE,
    ArrowLeft: -1,
    ArrowRight: 1,
  } as Record<string, number>)[e.key]
  if (!d)
    return
  const current = Number((document.activeElement as HTMLElement | null)?.dataset.cell)
  if (Number.isNaN(current))
    return
  const next = current + d
  if (!isCenterCell(next))
    return
  e.preventDefault()
  grid.value?.querySelector<HTMLElement>(`[data-cell="${next}"]`)?.focus()
}

/** Trait de victoire, en coordonnées de la grille 5×5 (centre des cases). */
const strike = computed(() => {
  const cells = winningCells.value
  if (cells.length < 2)
    return null
  const a = pos(cells[0])
  const b = pos(cells[cells.length - 1])
  const dx = Math.sign(b.col - a.col)
  const dy = Math.sign(b.row - a.row)
  const k = 0.3
  return {
    x1: a.col + 0.5 - dx * k,
    y1: a.row + 0.5 - dy * k,
    x2: b.col + 0.5 + dx * k,
    y2: b.row + 0.5 + dy * k,
  }
})

const status = computed(() => {
  if (draw.value)
    return t('components.minigame.TicTacToe.draw')
  if (winner.value) {
    return t(winner.value === 'player'
      ? 'components.minigame.TicTacToe.won'
      : 'components.minigame.TicTacToe.lost')
  }
  return t(turn.value === 'player'
    ? 'components.minigame.TicTacToe.yourTurn'
    : 'components.minigame.TicTacToe.thinking')
})

defineExpose({ findBestMove })
</script>

<template>
  <div class="ttt h-full min-h-0 w-full flex flex-1 flex-col select-none items-center gap-2 p-2">
    <!-- Qui joue : deux pastilles, la courante est mise en avant -->
    <div class="max-w-sm w-full flex shrink-0 items-center justify-between gap-2 text-sm font-bold">
      <div
        class="ttt-chip"
        :class="turn === 'player' && !finished ? 'ttt-chip-active text-brand-ink' : 'opacity-60'"
      >
        <span class="i-carbon:circle-outline text-base" aria-hidden="true" />
        {{ t('components.minigame.TicTacToe.you') }}
      </div>
      <div class="min-w-0 flex-1 truncate text-center text-xs text-gray-600 font-medium dark:text-gray-300" aria-hidden="true">
        {{ status }}
      </div>
      <div
        class="ttt-chip"
        :class="turn === 'ai' && !finished ? 'ttt-chip-active text-amber-600 dark:text-amber-400' : 'opacity-60'"
      >
        {{ t('components.minigame.TicTacToe.opponent') }}
        <span class="i-carbon:close text-base" aria-hidden="true" />
      </div>
    </div>
    <span class="sr-only" role="status" aria-live="polite">{{ announce }}</span>

    <div class="ttt-stage min-h-0 w-full flex-1">
      <div
        ref="grid"
        class="ttt-grid"
        role="group"
        :aria-label="t('components.minigame.TicTacToe.board')"
        @keydown="onKeydown"
      >
        <!-- Plateau visible : la grille 3×3 du milieu -->
        <div class="ttt-surface" aria-hidden="true" />

        <template v-for="(mark, i) in board" :key="i">
          <button
            v-if="isCenterCell(i)"
            type="button"
            class="ttt-cell ttt-cell-visible border-gray-300 dark:border-gray-600"
            :class="[
              lineClasses(i),
              !mark && turn === 'player' && !finished ? 'ttt-cell-free' : '',
              winningCells.includes(i) ? (winner === 'player' ? 'ttt-win-player' : 'ttt-win-ai') : '',
            ]"
            :data-cell="i"
            :aria-label="cellLabel(i)"
            :aria-disabled="!!mark || finished || turn !== 'player'"
            @click="play(i)"
          >
            <svg v-if="mark" class="ttt-mark" viewBox="0 0 100 100" fill="none" aria-hidden="true">
              <circle
                v-if="mark === 'player'"
                class="ttt-draw text-brand-ink"
                cx="50" cy="50" r="30" pathLength="1"
              />
              <template v-else>
                <path class="ttt-draw text-amber-500" d="M24 24 L76 76" pathLength="1" />
                <path class="ttt-draw ttt-draw-2 text-amber-500" d="M76 24 L24 76" pathLength="1" />
              </template>
            </svg>
          </button>
          <!-- Couronne extérieure : ni bouton, ni focus, ni survol, ni aria. -->
          <div
            v-else
            class="ttt-cell"
            :class="winningCells.includes(i) ? (winner === 'player' ? 'ttt-win-player' : 'ttt-win-ai') : ''"
            aria-hidden="true"
            @click="play(i)"
          >
            <svg v-if="mark" class="ttt-mark" viewBox="0 0 100 100" fill="none">
              <circle
                v-if="mark === 'player'"
                class="ttt-draw text-brand-ink"
                cx="50" cy="50" r="30" pathLength="1"
              />
              <template v-else>
                <path class="ttt-draw text-amber-500" d="M24 24 L76 76" pathLength="1" />
                <path class="ttt-draw ttt-draw-2 text-amber-500" d="M76 24 L24 76" pathLength="1" />
              </template>
            </svg>
          </div>
        </template>

        <svg v-if="strike" class="ttt-strike" viewBox="0 0 5 5" aria-hidden="true">
          <line
            :x1="strike.x1" :y1="strike.y1" :x2="strike.x2" :y2="strike.y2"
            pathLength="1"
            :class="winner === 'player' ? 'text-brand-ink' : 'text-amber-500'"
          />
        </svg>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ttt {
  -webkit-tap-highlight-color: transparent;
}

.ttt-chip {
  @apply flex items-center gap-1 rounded-full px-2.5 py-1 transition-all duration-200;
}

.ttt-chip-active {
  background: rgb(var(--brand-solid) / 0.14);
  box-shadow: inset 0 0 0 1.5px currentColor;
}

/* Zone mesurée : le plateau carré tient toujours dans la place restante. */
.ttt-stage {
  container-type: size;
  display: flex;
  align-items: center;
  justify-content: center;
}

.ttt-grid {
  position: relative;
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  grid-template-rows: repeat(5, 1fr);
  width: min(100cqw, 100cqh);
  height: min(100cqw, 100cqh);
}

/* Le fond du plateau : 3×3 au milieu des 5×5. */
.ttt-surface {
  position: absolute;
  inset: 20%;
  border-radius: 1rem;
  @apply bg-gray-100 dark:bg-gray-800;
}

.ttt-cell {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: default;
  outline: none;
}

.ttt-cell-visible {
  cursor: default;
  border-radius: 0;
  background: transparent;
}

.ttt-cell-free {
  cursor: pointer;
}

@media (hover: hover) {
  .ttt-cell-free:hover {
    background: rgb(var(--brand-solid) / 0.1);
  }
}

.ttt-cell-visible:focus-visible {
  box-shadow: inset 0 0 0 3px rgb(var(--brand-solid));
  border-radius: 0.5rem;
}

.ttt-mark {
  width: 72%;
  height: 72%;
  overflow: visible;
}

.ttt-draw {
  stroke: currentColor;
  stroke-width: 11;
  stroke-linecap: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  animation: ttt-draw 0.28s ease-out forwards;
}

.ttt-draw-2 {
  animation-delay: 0.14s;
}

.ttt-win-player {
  background: rgb(var(--brand-solid) / 0.16);
}

.ttt-win-ai {
  background: rgb(245 158 11 / 0.18);
}

.ttt-strike {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.ttt-strike line {
  stroke: currentColor;
  stroke-width: 0.13;
  stroke-linecap: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
  animation: ttt-draw 0.5s 0.25s ease-out forwards;
}

@keyframes ttt-draw {
  to {
    stroke-dashoffset: 0;
  }
}
</style>
