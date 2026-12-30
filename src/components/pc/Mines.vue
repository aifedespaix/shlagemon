<script setup lang="ts">
import type { PcGameLevel } from '~/data/pc/games'
import type { MinesAction, MinesBoard, MinesLevel } from '~/utils/minesweeper'
import { createBoard, MINES_LEVELS, minesLeft, minesLevelNumber, play } from '~/utils/minesweeper'

/**
 * "Démineur de bouses": the cybercafé's minesweeper. A tap or click does what
 * the mode says (dig or flag), a long press or right-click does the other one.
 * Each level pays loot boxes once a day.
 */
const { t } = useI18n()
const games = usePcGamesStore()
const sfx = usePcSfx()

const level = ref<MinesLevel>('easy')
const board = ref<MinesBoard>(createBoard(level.value))
/** What a tap does (dig or flag); the long press does the other. */
const mode = ref<MinesAction>('open')
const other = computed<MinesAction>(() => mode.value === 'open'
  ? 'flag'
  : 'open')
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

/** @returns Whether the gesture changed the board. */
function act(index: number, action: MinesAction): boolean {
  const done = play(board.value, index, action)
  if (done === 'flag')
    sfx.play('gMark')
  else if (done)
    afterMove()
  return done !== null
}

const modes = computed(() => [
  {
    value: 'open' as const,
    label: t('components.pc.Mines.mode_open'),
    icon: 'i-mdi:shovel',
  },
  {
    value: 'flag' as const,
    label: t('components.pc.Mines.mode_flag'),
    icon: 'i-mdi:flag',
    color: 'bg-red-700',
  },
] as const)

/* Long press on touch screens: the other action. */
const LONG_PRESS_MS = 350
/** A finger that slides further than this is not pressing. */
const PRESS_SLOP_PX = 12
let pressTimer: ReturnType<typeof setTimeout> | undefined
let pressed = false
let byTouch = false
let pressStart = { x: 0, y: 0 }
function cancelPress() {
  clearTimeout(pressTimer)
}
function onPointerDown(event: PointerEvent, index: number) {
  cancelPress()
  pressed = false
  byTouch = event.pointerType !== 'mouse'
  if (!byTouch)
    return
  pressStart = { x: event.clientX, y: event.clientY }
  pressTimer = setTimeout(() => {
    pressed = true
    if (act(index, other.value))
      navigator.vibrate?.(30)
  }, LONG_PRESS_MS)
}
function onPointerMove(event: PointerEvent) {
  if (Math.hypot(event.clientX - pressStart.x, event.clientY - pressStart.y) > PRESS_SLOP_PX)
    cancelPress()
}
function onClick(index: number) {
  if (pressed) {
    pressed = false
    return
  }
  act(index, mode.value)
}
/** Right-click. Touch browsers also fire it on a long press, already handled. */
function onContextMenu(index: number) {
  if (!byTouch)
    act(index, other.value)
}
onBeforeUnmount(cancelPress)

/** F switches between dig and flag, wherever the focus is. */
useEventListener('keydown', (event: KeyboardEvent) => {
  if (helpOpen.value || event.repeat || event.ctrlKey || event.metaKey || event.altKey)
    return
  if (event.key === 'f' || event.key === 'F') {
    event.preventDefault()
    sfx.play('pcClick')
    mode.value = other.value
  }
})

/* Keyboard: arrows move, Enter or Space acts, Shift+Enter does the other action. */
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
  byTouch = false
  pressed = false
  const move = moves[event.key]
  if (move) {
    event.preventDefault()
    const nx = Math.min(cols - 1, Math.max(0, x + move[0]))
    const ny = Math.min(rows - 1, Math.max(0, y + move[1]))
    focusCell(ny * cols + nx)
  }
  else if (event.key === 'Enter' && event.shiftKey) {
    event.preventDefault()
    act(index, other.value)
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
          :style="{ height: `${cellSizeFor(width, height)}px`, fontSize: `${Math.round(cellSizeFor(width, height) * 0.55)}px`, touchAction: 'manipulation', WebkitTouchCallout: 'none' }"
          :aria-label="cellLabel(i - 1)"
          @click="onClick(i - 1)"
          @contextmenu.prevent="onContextMenu(i - 1)"
          @pointerdown="onPointerDown($event, i - 1)"
          @pointermove="onPointerMove"
          @pointerup="cancelPress"
          @pointerleave="cancelPress"
          @pointercancel="cancelPress"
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
      <PcGameModeToggle
        v-model="mode"
        :options="modes"
        :label="t(`components.pc.Mines.switch_${mode}`)"
      />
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
