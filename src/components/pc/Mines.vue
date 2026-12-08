<script setup lang="ts">
import type { MinesBoard, MinesLevel } from '~/utils/minesweeper'
import { chord, createBoard, MINES_LEVELS, minesLeft, reveal, toggleFlag } from '~/utils/minesweeper'

/**
 * "Démineur de bouses": the cybercafé's minesweeper. Click to open a cell,
 * right-click, long press or the flag mode to flag a pat. Each level pays a
 * reward once a day.
 */
const { t } = useI18n()
const games = usePcGamesStore()

const level = ref<MinesLevel>('easy')
const board = ref<MinesBoard>(createBoard(level.value))
/** Touch screens: a tap flags instead of opening. */
const flagMode = ref(false)
const seconds = ref(0)
const result = ref<{ reward: number, record: boolean } | null>(null)

const timer = useIntervalFn(() => {
  seconds.value = Math.min(999, seconds.value + 1)
}, 1000, { immediate: false })

function newGame(next: MinesLevel = level.value) {
  level.value = next
  board.value = createBoard(next)
  seconds.value = 0
  result.value = null
  timer.pause()
}

const status = computed(() => board.value.status)
const left = computed(() => minesLeft(board.value))

function afterMove() {
  if (status.value === 'playing' && !timer.isActive.value)
    timer.resume()
  if (status.value === 'won' || status.value === 'lost')
    timer.pause()
  if (status.value === 'won' && !result.value)
    result.value = games.winMines(level.value, seconds.value)
}

function open(index: number) {
  const cell = board.value.cells[index]
  if (flagMode.value && board.value.status === 'playing' && !cell?.open) {
    flag(index)
    return
  }
  if (cell?.open)
    chord(board.value, index)
  else
    reveal(board.value, index)
  afterMove()
}

function flag(index: number) {
  toggleFlag(board.value, index)
}

/* Long press flags on touch screens. */
let pressTimer: ReturnType<typeof setTimeout> | undefined
let pressed = false
function onPointerDown(event: PointerEvent, index: number) {
  if (event.pointerType !== 'touch')
    return
  pressed = false
  pressTimer = setTimeout(() => {
    pressed = true
    flag(index)
    navigator.vibrate?.(30)
  }, 450)
}
function onPointerUp() {
  clearTimeout(pressTimer)
}
function onClick(index: number) {
  if (pressed) {
    pressed = false
    return
  }
  open(index)
}

/* Keyboard: arrows move, Enter or Space opens, F flags. */
const grid = ref<HTMLElement | null>(null)
const focusIndex = ref(0)
function focusCell(index: number) {
  focusIndex.value = index
  grid.value?.querySelector<HTMLElement>(`[data-cell="${index}"]`)?.focus()
}
function onKeydown(event: KeyboardEvent, index: number) {
  const { cols, rows } = board.value
  const x = index % cols
  const y = Math.floor(index / cols)
  const moves: Record<string, [number, number]> = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
  }
  const move = moves[event.key]
  if (move) {
    event.preventDefault()
    const nx = Math.min(cols - 1, Math.max(0, x + move[0]))
    const ny = Math.min(rows - 1, Math.max(0, y + move[1]))
    focusCell(ny * cols + nx)
  }
  else if (event.key === 'f' || event.key === 'F') {
    event.preventDefault()
    flag(index)
  }
}

/* Cells as large as the window allows, up to 36 px. */
const root = ref<HTMLElement | null>(null)
const { width: rootWidth, height: rootHeight } = useElementSize(root)
const cellSize = computed(() => {
  const { cols, rows } = board.value
  const byWidth = (rootWidth.value - 36) / cols
  const byHeight = (rootHeight.value - 190) / rows
  return Math.max(18, Math.floor(Math.min(36, byWidth, byHeight)))
})
const boardWidth = computed(() => `${cellSize.value * board.value.cols + 32}px`)

const cellCount = computed(() => board.value.cols * board.value.rows)

function cellState(index: number) {
  return board.value.cells[index] ?? {
    mine: false,
    around: 0,
    open: false,
    flag: false,
  }
}

function cellLabel(index: number): string {
  const cell = cellState(index)
  const x = (index % board.value.cols) + 1
  const y = Math.floor(index / board.value.cols) + 1
  const where = t('components.pc.Mines.cell', { x, y })
  if (cell.flag && !(status.value === 'lost' && cell.mine))
    return `${where}, ${t('components.pc.Mines.flagged')}`
  if (!cell.open)
    return `${where}, ${t('components.pc.Mines.closed')}`
  if (cell.mine)
    return `${where}, ${t('components.pc.Mines.pat')}`
  return `${where}, ${t('components.pc.Mines.around', { n: cell.around }, cell.around)}`
}

const numberColors = [
  '',
  'text-blue-600',
  'text-green-700',
  'text-red-600',
  'text-indigo-800',
  'text-amber-800',
  'text-teal-600',
  'text-gray-900',
  'text-gray-500',
]

const face = computed(() => {
  if (status.value === 'won')
    return 'i-mdi:sunglasses'
  if (status.value === 'lost')
    return 'i-mdi:emoticon-sick-outline'
  return 'i-mdi:emoticon-poop'
})

const lcd = (n: number) => String(Math.max(-99, Math.min(999, n))).padStart(3, '0')
const rewardToday = computed(() => games.minesRewardAvailable(level.value))
</script>

<template>
  <div ref="root" class="tiny-scrollbar h-full min-h-0 flex flex-col items-center gap-2 overflow-auto bg-gray-200 p-2 dark:bg-gray-800">
    <div class="flex flex-wrap items-center justify-center gap-1" role="radiogroup" :aria-label="t('components.pc.Mines.level')">
      <button
        v-for="l in MINES_LEVELS"
        :key="l"
        type="button"
        role="radio"
        :aria-checked="level === l"
        class="rounded-md px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-blue-500"
        :class="level === l ? 'bg-blue-600 text-white' : 'bg-white text-gray-700 hover:bg-gray-100 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600'"
        @click="newGame(l)"
      >
        {{ t(`components.pc.Mines.levels.${l}`) }}
      </button>
    </div>

    <div class="w-full flex flex-col border-4 border-b-white border-l-gray-400 border-r-white border-t-gray-400 bg-gray-300 p-1.5 dark:border-b-gray-600 dark:border-l-gray-900 dark:border-r-gray-600 dark:border-t-gray-900 dark:bg-gray-700" :style="{ maxWidth: boardWidth }">
      <div class="mb-1.5 flex items-center justify-between gap-2">
        <span class="rounded bg-black px-1.5 text-xl text-red-500 font-bold leading-7 font-mono tabular-nums" role="img" :aria-label="t('components.pc.Mines.left', { n: left })">{{ lcd(left) }}</span>
        <button
          type="button"
          class="h-9 w-9 flex items-center justify-center border-2 border-b-gray-500 border-l-white border-r-gray-500 border-t-white bg-gray-300 active:border-b-white active:border-l-gray-500 active:border-r-white active:border-t-gray-500 dark:bg-gray-600 focus-visible:outline-2 focus-visible:outline-blue-500"
          :aria-label="t('components.pc.Mines.restart')"
          @click="newGame()"
        >
          <span class="h-6 w-6" :class="[face, status === 'lost' ? 'text-green-700' : 'text-amber-800 dark:text-amber-400']" aria-hidden="true" />
        </button>
        <span class="rounded bg-black px-1.5 text-xl text-red-500 font-bold leading-7 font-mono tabular-nums" role="timer" :aria-label="t('components.pc.Mines.time', { n: seconds })">{{ lcd(seconds) }}</span>
      </div>
      <div
        ref="grid"
        class="grid select-none border-4 border-b-white border-l-gray-500 border-r-white border-t-gray-500 dark:border-b-gray-500 dark:border-l-gray-900 dark:border-r-gray-500 dark:border-t-gray-900"
        :style="{ gridTemplateColumns: `repeat(${board.cols}, minmax(0, 1fr))` }"
        role="group"
        :aria-label="t('components.pc.Mines.grid')"
        @contextmenu.prevent
      >
        <button
          v-for="i in cellCount"
          :key="i"
          type="button"
          :data-cell="i - 1"
          :tabindex="focusIndex === i - 1 ? 0 : -1"
          class="aspect-square flex items-center justify-center p-0 text-sm font-black leading-none focus-visible:z-1 sm:text-base focus-visible:outline-2 focus-visible:outline-blue-500 focus-visible:-outline-offset-2"
          :class="cellState(i - 1).open
            ? [
              'border border-gray-400/70 dark:border-gray-600',
              board.exploded === i - 1 ? 'bg-red-500' : 'bg-gray-200 dark:bg-gray-500',
              numberColors[cellState(i - 1).around],
            ]
            : 'border-2 border-b-gray-500 border-l-white border-r-gray-500 border-t-white bg-gray-300 hover:bg-gray-200 dark:border-b-gray-800 dark:border-l-gray-400 dark:border-r-gray-800 dark:border-t-gray-400 dark:bg-gray-600 dark:hover:bg-gray-500'"
          :aria-label="cellLabel(i - 1)"
          :style="{ fontSize: `${Math.round(cellSize * 0.5)}px` }"
          @click="onClick(i - 1)"
          @contextmenu.prevent="flag(i - 1)"
          @pointerdown="onPointerDown($event, i - 1)"
          @pointerup="onPointerUp"
          @pointerleave="onPointerUp"
          @pointercancel="onPointerUp"
          @keydown="onKeydown($event, i - 1)"
          @focus="focusIndex = i - 1"
        >
          <span v-if="cellState(i - 1).flag && !(status === 'lost' && cellState(i - 1).mine)" class="i-mdi:flag h-[70%] w-[70%] text-red-600" aria-hidden="true" />
          <span v-else-if="cellState(i - 1).open && cellState(i - 1).mine" class="i-mdi:emoticon-poop h-[80%] w-[80%] text-amber-900" aria-hidden="true" />
          <span v-else-if="cellState(i - 1).open && cellState(i - 1).around" aria-hidden="true">{{ cellState(i - 1).around }}</span>
        </button>
      </div>
    </div>

    <div class="w-full flex flex-wrap items-center justify-center gap-2 text-xs" :style="{ maxWidth: boardWidth }">
      <button
        type="button"
        class="flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-blue-500"
        :class="flagMode ? 'bg-red-600 text-white' : 'bg-white text-gray-700 hover:bg-gray-100 dark:bg-gray-700 dark:text-gray-200'"
        :aria-pressed="flagMode"
        @click="flagMode = !flagMode"
      >
        <span class="i-mdi:flag h-4 w-4" aria-hidden="true" />
        {{ t('components.pc.Mines.flagMode') }}
      </button>
      <span class="flex-1 text-gray-600 dark:text-gray-300">
        <template v-if="rewardToday">
          {{ t('components.pc.Mines.reward') }}
          <UiCurrencyAmount :amount="games.minesReward(level)" currency="shlagidolar" />
        </template>
        <template v-else>{{ t('components.pc.Mines.rewardTaken') }}</template>
        <span v-if="games.minesBest[level] !== undefined"> · {{ t('components.pc.Mines.best', { n: games.minesBest[level] }) }}</span>
      </span>
    </div>

    <p class="min-h-5 text-center text-sm font-semibold" role="status">
      <template v-if="status === 'won' && result">
        {{ t('components.pc.Mines.won', { n: seconds }) }}
        <template v-if="result.reward">
          {{ t('components.pc.Mines.paid') }} <UiCurrencyAmount :amount="result.reward" currency="shlagidolar" />
        </template>
        <template v-if="result.record">
          {{ t('components.pc.Mines.record') }}
        </template>
      </template>
      <template v-else-if="status === 'lost'">
        {{ t('components.pc.Mines.lost') }}
      </template>
      <template v-else-if="status === 'ready'">
        {{ t('components.pc.Mines.hint') }}
      </template>
    </p>
  </div>
</template>
