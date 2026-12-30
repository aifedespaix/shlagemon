<script setup lang="ts">
import type { PcGameLevel } from '~/data/pc/games'
import type { ChessMove, ChessPosition, Piece } from '~/utils/chess'
import { pickChessPuzzle } from '~/data/pc/chessPuzzles'
import { bestDefence, colorOf, inCheck, isCheckmate, isStalemate, legalMoves, play } from '~/utils/chess'

/**
 * "Mat en N coups": White to move must checkmate Black in N moves at most,
 * whatever Black answers. Tap a white piece, then a highlighted square. Wrong
 * line? Restart the position as often as you like. Three levels (mate in 1, 2
 * and 3) pay loot boxes once a day each.
 */
const { t } = useI18n()
const games = usePcGamesStore()
const sfx = usePcSfx()
const reducedMotion = useReducedMotion()

const level = ref<PcGameLevel>(1)
const start = shallowRef<ChessPosition>(pickChessPuzzle(1))
const position = shallowRef<ChessPosition>(start.value)
const selected = ref(-1)
const used = ref(0)
/** Positions before each of White's moves, to take one back. */
const history = ref<{ position: ChessPosition, last: ChessMove | null }[]>([])
/** Black's last reply, highlighted so it is not missed. */
const last = ref<ChessMove | null>(null)
const thinking = ref(false)
const status = ref<'play' | 'won' | 'failed'>('play')
const failReason = ref<'noMate' | 'stalemate'>('noMate')
const boxes = ref<string[] | null>(null)
const helpOpen = ref(false)
const help = computed(() => [1, 2, 3].map(n => t(`components.pc.Chess.help.${n}`)))
let replyTimer: ReturnType<typeof setTimeout> | undefined

const left = computed(() => level.value - used.value)
const targets = computed(() => selected.value < 0
  ? []
  : legalMoves(position.value).filter(m => m.from === selected.value).map(m => m.to))
const check = computed(() => status.value === 'play' && inCheck(position.value))
const kingInCheck = computed(() => {
  const king = position.value.turn === 'w'
    ? 'K'
    : 'k'
  return inCheck(position.value)
    ? position.value.board.indexOf(king)
    : -1
})
const levelLabels = computed(() => ({
  1: t('components.pc.Chess.levels.1'),
  2: t('components.pc.Chess.levels.2'),
  3: t('components.pc.Chess.levels.3'),
}) as Record<PcGameLevel, string>)

function reset(next: ChessPosition = start.value) {
  clearTimeout(replyTimer)
  position.value = next
  selected.value = -1
  used.value = 0
  history.value = []
  last.value = null
  thinking.value = false
  status.value = 'play'
  boxes.value = null
}

function nextPuzzle(next: PcGameLevel = level.value) {
  level.value = next
  start.value = pickChessPuzzle(next)
  reset(start.value)
}

function finishWhiteMove(after: ChessPosition) {
  if (isCheckmate(after)) {
    status.value = 'won'
    sfx.play('gWin')
    boxes.value = games.winGame('chess', level.value)
    return
  }
  if (isStalemate(after)) {
    status.value = 'failed'
    sfx.play('gLose')
    failReason.value = 'stalemate'
    return
  }
  if (used.value >= level.value) {
    status.value = 'failed'
    sfx.play('gLose')
    failReason.value = 'noMate'
    return
  }
  thinking.value = true
  replyTimer = setTimeout(() => {
    const reply: ChessMove | null = bestDefence(after, left.value)
    if (reply) {
      sfx.play(position.value.board[reply.to] ? 'gChessTake' : 'gChessMove')
      position.value = play(after, reply)
      last.value = reply
    }
    thinking.value = false
  }, reducedMotion.value ? 0 : 450)
}

function onSquare(square: number) {
  if (status.value !== 'play' || thinking.value)
    return
  const piece = position.value.board[square]
  if (piece && colorOf(piece) === 'w') {
    selected.value = selected.value === square
      ? -1
      : square
    sfx.play('gTap')
    return
  }
  if (selected.value >= 0 && targets.value.includes(square)) {
    sfx.play(position.value.board[square] ? 'gChessTake' : 'gChessMove')
    history.value.push({ position: position.value, last: last.value })
    last.value = null
    const after = play(position.value, { from: selected.value, to: square })
    position.value = after
    selected.value = -1
    used.value++
    finishWhiteMove(after)
  }
}

const canUndo = computed(() => history.value.length > 0 && !thinking.value && status.value !== 'won')
function undo() {
  if (!canUndo.value)
    return
  const previous = history.value.pop()!
  position.value = previous.position
  last.value = previous.last
  used.value--
  selected.value = -1
  status.value = 'play'
  sfx.play('gChessMove')
}
useUndoKeys(undo, () => !helpOpen.value)
const shortcuts = computed(() => [
  {
    keys: 'U · Ctrl+Z',
    label: t('components.pc.Chess.undo'),
  },
])

const glyphs: Record<string, string> = {
  k: '♚',
  q: '♛',
  r: '♜',
  b: '♝',
  n: '♞',
  p: '♟',
}
const names: Record<string, string> = {
  k: 'king',
  q: 'queen',
  r: 'rook',
  b: 'bishop',
  n: 'knight',
  p: 'pawn',
}

function glyph(piece: Piece): string {
  return `${glyphs[piece.toLowerCase()]}\uFE0E`
}

function label(square: number): string {
  const piece = position.value.board[square]
  const where = `${'abcdefgh'[square % 8]}${8 - Math.floor(square / 8)}`
  if (!piece)
    return where
  return `${where}, ${t(`components.pc.Chess.${colorOf(piece) === 'w'
    ? 'white'
    : 'black'}`)} ${t(`components.pc.Chess.pieces.${names[piece.toLowerCase()]}`)}`
}

const outcome = computed(() => status.value === 'won'
  ? 'won'
  : status.value === 'failed'
    ? 'lost'
    : null)
const outcomeText = computed(() => status.value === 'won'
  ? t('components.pc.Chess.won')
  : t(failReason.value === 'stalemate'
      ? 'components.pc.Chess.stalemate'
      : 'components.pc.Chess.noMate'))
/** Footer button: same position again, or another problem after a win. */
function onRestart() {
  if (status.value === 'won')
    nextPuzzle()
  else
    reset()
}

onBeforeUnmount(() => clearTimeout(replyTimer))
</script>

<template>
  <PcGameShell
    v-model:help-open="helpOpen"
    game="chess"
    :title="t('components.pc.Screen.apps.chess')"
    :level="level"
    :labels="levelLabels"
    :help="help"
    :dirty="used > 0 && status === 'play'"
    :outcome="outcome"
    :outcome-text="outcomeText"
    :boxes="boxes"
    :shortcuts="shortcuts"
    @update:level="nextPuzzle"
    @restart="onRestart"
  >
    <template #stats>
      <div class="flex items-center justify-between gap-2">
        <span class="font-bold">{{ t('components.pc.Chess.goal', { n: level }, level) }}</span>
        <span class="tabular-nums" :class="check ? 'text-red-700 font-bold dark:text-red-300' : 'text-gray-700 dark:text-gray-200'">
          {{ check ? t('components.pc.Chess.check') : t('components.pc.Chess.left', { n: left }, left) }}
        </span>
      </div>
    </template>

    <template #default="{ width, height }">
      <div
        class="grid select-none overflow-hidden border-2 border-gray-700 dark:border-gray-300"
        :style="{ width: `${Math.min(width, height)}px`, height: `${Math.min(width, height)}px`, gridTemplateColumns: 'repeat(8, minmax(0, 1fr))', gridTemplateRows: 'repeat(8, minmax(0, 1fr))', fontSize: `${Math.max(16, Math.min(width, height) / 8 * 0.7)}px` }"
        role="grid"
        :aria-label="t('components.pc.Chess.board')"
      >
        <button
          v-for="(piece, i) in position.board"
          :key="i"
          type="button"
          role="gridcell"
          class="relative size-full min-h-0 min-w-0 flex items-center justify-center overflow-hidden p-0 leading-none focus-visible:outline-2 focus-visible:outline-blue-500 focus-visible:-outline-offset-2"
          :class="[
            (Math.floor(i / 8) + i) % 2 ? 'bg-emerald-700 dark:bg-emerald-800' : 'bg-amber-100 dark:bg-amber-200',
            selected === i ? 'ring-4 ring-inset ring-blue-500' : '',
            kingInCheck === i ? 'bg-red-400! dark:bg-red-500!' : '',
          ]"
          :style="{ touchAction: 'manipulation' }"
          :aria-label="label(i)"
          :aria-selected="selected === i"
          @click="onSquare(i)"
        >
          <span
            v-if="last && (last.from === i || last.to === i)"
            data-last
            class="pointer-events-none absolute inset-0 bg-yellow-400/55"
            aria-hidden="true"
          />
          <span
            v-if="piece"
            class="relative size-[84%] flex items-center justify-center border-2 rounded-full"
            :class="colorOf(piece) === 'w'
              ? 'border-gray-900 bg-white text-gray-900'
              : 'border-white bg-gray-900 text-white'"
            aria-hidden="true"
          ><span class="text-[0.82em] leading-none -mt-[4%]">{{ glyph(piece) }}</span></span>
          <span
            v-if="targets.includes(i)"
            class="pointer-events-none absolute rounded-full bg-blue-600/70"
            :class="piece ? 'inset-[6%] bg-transparent ring-4 ring-blue-600/80' : 'inset-[36%]'"
            aria-hidden="true"
          />
        </button>
      </div>
    </template>

    <template #actions>
      <UiButton variant="outline" tone="neutral" size="md" native-type="button" class="h-11" :disabled="!canUndo" @click="undo">
        <span class="i-carbon:undo mr-1 h-5 w-5 shrink-0" aria-hidden="true" />
        {{ t('components.pc.Chess.undo') }}
      </UiButton>
    </template>
  </PcGameShell>
</template>
