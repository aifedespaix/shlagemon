<script setup lang="ts">
import type { PcGameLevel } from '~/data/pc/games'
import type { MinesBoard, MinesLevel } from '~/utils/minesweeper'
import { chord, createBoard, MINES_LEVELS, minesLeft, minesLevelNumber, reveal, toggleFlag } from '~/utils/minesweeper'

/**
 * "Démineur de bouses": the cybercafé's minesweeper. Click to open a cell,
 * right-click, long press or the flag mode to flag a pat. Each level pays
 * loot boxes once a day.
 */
const { t } = useI18n()
const games = usePcGamesStore()
const sfx = usePcSfx()

const level = ref<MinesLevel>('easy')
const board = ref<MinesBoard>(createBoard(level.value))
/** Touch screens: a tap flags instead of opening. */
const flagMode = ref(false)
const seconds = ref(0)
const result = ref<{ boxes: string[], record: boolean } | null>(null)
const helpOpen = ref(false)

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
  if (status.value === 'won' && !result.value) {
    sfx.play('gWin')
    result.value = games.winMines(level.value, seconds.value)
  }
  else if (status.value === 'lost') {
    sfx.play('gBoom')
  }
  else {
    sfx.play('gTap')
  }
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
  sfx.play('gMark')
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

/** Cells as large as the play area allows, up to 40 px. */
function cellSizeFor(width: number, height: number) {
  const { cols, rows } = board.value
  return Math.max(16, Math.floor(Math.min(40, (width - 8) / cols, (height - 8) / rows)))
}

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

/** Each number has its own colour in both themes. */
const numberColors = [
  '',
  'text-blue-700 dark:text-blue-300',
  'text-green-700 dark:text-green-300',
  'text-red-700 dark:text-red-300',
  'text-indigo-800 dark:text-indigo-300',
  'text-amber-800 dark:text-amber-300',
  'text-teal-700 dark:text-teal-300',
  'text-gray-900 dark:text-gray-100',
  'text-gray-600 dark:text-gray-300',
]

const clock = computed(() => `${Math.floor(seconds.value / 60)}:${String(seconds.value % 60).padStart(2, '0')}`)
const outcome = computed(() => status.value === 'won'
  ? 'won'
  : status.value === 'lost'
    ? 'lost'
    : null)
const outcomeText = computed(() => status.value === 'won'
  ? `${t('components.pc.Mines.won', { n: seconds.value })}${result.value?.record
    ? ` ${t('components.pc.Mines.record')}`
    : ''}`
  : t('components.pc.Mines.lost'))
const help = computed(() => [1, 2, 3].map(n => t(`components.pc.Mines.help.${n}`)))
const levelNumber = computed(() => minesLevelNumber(level.value))
const levelLabels = computed(() => Object.fromEntries(MINES_LEVELS.map(l => [
  minesLevelNumber(l),
  t(`components.pc.Mines.levels.${l}`),
])) as Record<PcGameLevel, string>)
function pickLevel(n: PcGameLevel) {
  newGame(MINES_LEVELS[n - 1])
}
</script>

<template>
  <PcGameShell
    v-model:help-open="helpOpen"
    game="mines"
    :title="t('components.pc.Screen.apps.mines')"
    :level="levelNumber"
    :labels="levelLabels"
    :help="help"
    :dirty="status === 'playing'"
    :outcome="outcome"
    :outcome-text="outcomeText"
    :boxes="result?.boxes ?? null"
    :restart-label="t('components.pc.Mines.restart')"
    @update:level="pickLevel"
    @restart="newGame()"
  >
    <template #default="{ width, height }">
      <div
        ref="grid"
        class="grid select-none border-2 border-gray-500 bg-gray-400 dark:border-gray-400 dark:bg-gray-500"
        :style="{ gridTemplateColumns: `repeat(${board.cols}, ${cellSizeFor(width, height)}px)`, gap: '1px' }"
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
          class="flex items-center justify-center p-0 font-black leading-none focus-visible:z-1 focus-visible:outline-2 focus-visible:outline-blue-600 focus-visible:-outline-offset-2"
          :class="cellState(i - 1).open
            ? [board.exploded === i - 1 ? 'bg-red-500' : 'bg-gray-100 dark:bg-gray-800', numberColors[cellState(i - 1).around]]
            : 'bg-gray-300 hover:bg-gray-200 active:bg-gray-100 dark:bg-gray-600 dark:hover:bg-gray-500'"
          :style="{ height: `${cellSizeFor(width, height)}px`, fontSize: `${Math.round(cellSizeFor(width, height) * 0.55)}px`, touchAction: 'manipulation' }"
          :aria-label="cellLabel(i - 1)"
          @click="onClick(i - 1)"
          @contextmenu.prevent="flag(i - 1)"
          @pointerdown="onPointerDown($event, i - 1)"
          @pointerup="onPointerUp"
          @pointerleave="onPointerUp"
          @pointercancel="onPointerUp"
          @keydown="onKeydown($event, i - 1)"
          @focus="focusIndex = i - 1"
        >
          <span v-if="cellState(i - 1).flag && !(status === 'lost' && cellState(i - 1).mine)" class="i-mdi:flag h-[75%] w-[75%] text-red-600 dark:text-red-400" aria-hidden="true" />
          <span v-else-if="cellState(i - 1).open && cellState(i - 1).mine" class="i-mdi:emoticon-poop h-[80%] w-[80%] text-amber-900 dark:text-amber-400" aria-hidden="true" />
          <span v-else-if="cellState(i - 1).open && cellState(i - 1).around" aria-hidden="true">{{ cellState(i - 1).around }}</span>
        </button>
      </div>
    </template>

    <template #controls>
      <div class="grid grid-cols-2 gap-1.5" role="radiogroup" :aria-label="t('components.pc.Mines.mode')">
        <button
          v-for="m in ['open', 'flag']"
          :key="m"
          type="button"
          role="radio"
          :aria-checked="(m === 'flag') === flagMode"
          class="h-12 flex items-center justify-center gap-2 border-2 rounded-lg text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-blue-500"
          :class="(m === 'flag') === flagMode
            ? 'border-blue-700 bg-blue-700 text-white'
            : 'border-gray-300 bg-white text-gray-800 hover:bg-gray-100 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:hover:bg-gray-600'"
          @click="flagMode = m === 'flag'"
        >
          <span :class="m === 'flag' ? 'i-mdi:flag' : 'i-mdi:hand-pointing-up'" class="h-5 w-5" aria-hidden="true" />
          {{ t(`components.pc.Mines.mode_${m}`) }}
        </button>
      </div>
    </template>

    <template #actions>
      <span class="flex items-center gap-1 text-sm font-bold tabular-nums" role="img" :aria-label="t('components.pc.Mines.left', { n: left })">
        <span class="i-mdi:flag h-5 w-5 text-red-600 dark:text-red-400" aria-hidden="true" />{{ left }}
      </span>
      <span class="flex items-center gap-1 text-sm font-bold tabular-nums" role="timer" :aria-label="t('components.pc.Mines.time', { n: seconds })">
        <span class="i-carbon:timer h-5 w-5" aria-hidden="true" />{{ clock }}
      </span>
    </template>
  </PcGameShell>
</template>
