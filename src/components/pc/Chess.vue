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
const thinking = ref(false)
const status = ref<'play' | 'won' | 'failed'>('play')
const failReason = ref<'noMate' | 'stalemate'>('noMate')
const boxes = ref<string[] | null>(null)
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
    const after = play(position.value, { from: selected.value, to: square })
    position.value = after
    selected.value = -1
    used.value++
    finishWhiteMove(after)
  }
}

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

onBeforeUnmount(() => clearTimeout(replyTimer))
</script>

<template>
  <div class="tiny-scrollbar h-full min-h-0 flex flex-col items-center gap-2 overflow-auto bg-gray-100 p-2 dark:bg-gray-800">
    <PcGameLevelPicker game="chess" :model-value="level" :labels="levelLabels" class="max-w-md shrink-0" @update:model-value="nextPuzzle" />

    <div class="max-w-[22rem] w-full flex items-center justify-between text-sm">
      <span class="font-bold">{{ t('components.pc.Chess.goal', { n: level }, level) }}</span>
      <span class="text-gray-600 tabular-nums dark:text-gray-300">{{ t('components.pc.Chess.left', { n: left }, left) }}</span>
    </div>

    <div
      class="grid aspect-square max-w-[22rem] w-full shrink-0 select-none overflow-hidden border-2 border-gray-700 dark:border-gray-300"
      style="grid-template-columns: repeat(8, minmax(0, 1fr)); grid-template-rows: repeat(8, minmax(0, 1fr))"
      role="grid"
      :aria-label="t('components.pc.Chess.board')"
    >
      <button
        v-for="(piece, i) in position.board"
        :key="i"
        type="button"
        role="gridcell"
        class="relative size-full min-h-0 min-w-0 flex items-center justify-center overflow-hidden p-0 text-[clamp(18px,6.2vw,34px)] leading-none focus-visible:outline-2 focus-visible:outline-blue-500 focus-visible:-outline-offset-2"
        :class="[
          (Math.floor(i / 8) + i) % 2 ? 'bg-emerald-600 dark:bg-emerald-800' : 'bg-amber-100 dark:bg-amber-200',
          selected === i ? 'ring-4 ring-inset ring-blue-500' : '',
          kingInCheck === i ? 'bg-red-400! dark:bg-red-500!' : '',
        ]"
        :aria-label="label(i)"
        :aria-selected="selected === i"
        @click="onSquare(i)"
      >
        <span
          v-if="piece"
          class="size-[84%] flex items-center justify-center border-2 rounded-full"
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

    <div class="max-w-[22rem] w-full flex justify-between gap-2">
      <UiButton variant="outline" tone="neutral" size="sm" native-type="button" :disabled="status === 'won' || (!used && !thinking)" @click="reset()">
        {{ t('components.pc.Chess.restart') }}
      </UiButton>
      <UiButton variant="outline" tone="brand" size="sm" native-type="button" @click="nextPuzzle()">
        {{ t('components.pc.Chess.next') }}
      </UiButton>
    </div>

    <div class="min-h-6 text-center text-sm" role="status">
      <template v-if="status === 'won' && boxes">
        <p class="m-0 font-semibold">
          {{ t('components.pc.Chess.won') }}
        </p>
        <PcGameReward game="chess" :boxes="boxes" />
      </template>
      <p v-else-if="status === 'failed'" class="m-0 text-amber-700 font-semibold dark:text-amber-300">
        {{ t(failReason === 'stalemate' ? 'components.pc.Chess.stalemate' : 'components.pc.Chess.noMate') }}
      </p>
      <p v-else-if="check" class="m-0 text-red-600 font-semibold dark:text-red-400">
        {{ t('components.pc.Chess.check') }}
      </p>
      <p v-else-if="!used" class="m-0 text-gray-600 dark:text-gray-300">
        {{ t('components.pc.Chess.hint') }}
      </p>
    </div>
  </div>
</template>
