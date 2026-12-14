<script setup lang="ts">
import type { PcGameLevel } from '~/data/pc/games'
import type { PicrossMark, PicrossPuzzle } from '~/utils/picross'
import { generatePicross, isSolved, lineDone } from '~/utils/picross'
import { hashSeed } from '~/utils/seededRandom'

/**
 * Picross: fill the grid so that each row and column shows the lengths of its
 * runs of filled cells. Tap or drag to fill, switch to the cross tool (or
 * right-click) to mark cells you know are empty. Three levels pay loot boxes
 * once a day each.
 */
const { t } = useI18n()
const games = usePcGamesStore()
const sfx = usePcSfx()

const level = ref<PcGameLevel>(1)
const puzzle = shallowRef<PicrossPuzzle>(generatePicross(1, hashSeed('picross', Date.now())))
const marks = ref<PicrossMark[]>(Array.from({ length: puzzle.value.size ** 2 }).fill(0))
const tool = ref<1 | 2>(1)
const boxes = ref<string[] | null>(null)
const cursor = ref(0)
const confirming = ref(false)

const size = computed(() => puzzle.value.size)
const filledCount = computed(() => marks.value.filter(m => m === 1).length)
const won = computed(() => boxes.value !== null)
const levelLabels = computed(() => ({
  1: t('components.pc.Picross.levels.1'),
  2: t('components.pc.Picross.levels.2'),
  3: t('components.pc.Picross.levels.3'),
}) as Record<PcGameLevel, string>)

function start(next: PcGameLevel = level.value) {
  level.value = next
  puzzle.value = generatePicross(next, hashSeed('picross', next, Date.now(), Math.random()))
  marks.value = Array.from({ length: puzzle.value.size ** 2 }).fill(0)
  boxes.value = null
  cursor.value = 0
  confirming.value = false
}

const toolLabel = computed(() => t(tool.value === 1
  ? 'components.pc.Picross.fill'
  : 'components.pc.Picross.cross'))

function toggleTool() {
  tool.value = tool.value === 1
    ? 2
    : 1
}

/** Two-step reset: the first press arms the button, the second wipes the grid. */
let confirmTimer: ReturnType<typeof setTimeout> | undefined

function onClear() {
  if (won.value || !filledCount.value)
    return
  if (!confirming.value) {
    confirming.value = true
    confirmTimer = setTimeout(() => (confirming.value = false), 3000)
    return
  }
  clearTimeout(confirmTimer)
  confirming.value = false
  marks.value = marks.value.map(() => 0)
}

onBeforeUnmount(() => clearTimeout(confirmTimer))

/* ---------- Sizes ---------- */

const wrap = ref<HTMLElement | null>(null)
const { width } = useElementSize(wrap)
const rowDepth = computed(() => Math.max(...puzzle.value.rows.map(r => r.length)))
const colDepth = computed(() => Math.max(...puzzle.value.cols.map(c => c.length)))
const cell = computed(() => {
  let c = size.value <= 5
    ? 48
    : 32
  for (let i = 0; i < 3; i++) {
    const font = Math.max(9, c * 0.45)
    const clueWidth = rowDepth.value * font * 1.2 + 8
    c = Math.max(14, Math.min(size.value <= 5
      ? 48
      : 32, Math.floor((width.value - clueWidth - 12) / size.value)))
  }
  return c
})
const font = computed(() => Math.max(9, Math.round(cell.value * 0.45)))
const clueWidth = computed(() => Math.round(rowDepth.value * font.value * 1.2 + 8))
const clueHeight = computed(() => Math.round(colDepth.value * font.value * 1.2 + 6))

/* ---------- Painting ---------- */

let paintValue: PicrossMark = 1
let painting = false

function cellAt(event: PointerEvent): number | null {
  const el = document.elementFromPoint(event.clientX, event.clientY) as HTMLElement | null
  const raw = el?.closest<HTMLElement>('[data-cell]')?.dataset.cell
  return raw === undefined
    ? null
    : Number(raw)
}

function paint(index: number) {
  if (marks.value[index] !== paintValue) {
    marks.value[index] = paintValue
    sfx.play(paintValue === 0
      ? 'gTap'
      : 'gMark')
  }
}

function check() {
  if (!won.value && isSolved(puzzle.value, marks.value)) {
    sfx.play('gWin')
    boxes.value = games.winGame('picross', level.value)
  }
}

function onPointerDown(event: PointerEvent) {
  if (won.value)
    return
  const index = cellAt(event)
  if (index === null)
    return
  event.preventDefault()
  const wanted: PicrossMark = event.button === 2
    ? 2
    : tool.value
  paintValue = marks.value[index] === wanted
    ? 0
    : wanted
  painting = true
  cursor.value = index
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  paint(index)
}

function onPointerMove(event: PointerEvent) {
  if (!painting)
    return
  const index = cellAt(event)
  if (index !== null)
    paint(index)
}

function onPointerUp() {
  if (!painting)
    return
  painting = false
  check()
}

function onKeydown(event: KeyboardEvent) {
  const n = size.value
  const x = cursor.value % n
  const y = Math.floor(cursor.value / n)
  const moves: Record<string, [number, number]> = {
    ArrowUp: [0, -1],
    ArrowDown: [0, 1],
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
  }
  const move = moves[event.key]
  if (move) {
    event.preventDefault()
    cursor.value = Math.min(n - 1, Math.max(0, y + move[1])) * n + Math.min(n - 1, Math.max(0, x + move[0]))
    return
  }
  if (event.key.toLowerCase() === 't') {
    event.preventDefault()
    toggleTool()
    return
  }
  if (won.value)
    return
  const wanted: PicrossMark | null = event.key === ' ' || event.key === 'Enter'
    ? tool.value
    : event.key.toLowerCase() === 'x'
      ? 2
      : null
  if (wanted === null)
    return
  event.preventDefault()
  marks.value[cursor.value] = marks.value[cursor.value] === wanted
    ? 0
    : wanted
  check()
}

/* ---------- Clues ---------- */

const rowDone = computed(() => puzzle.value.rows.map((clues, y) => lineDone(clues, marks.value.slice(y * size.value, (y + 1) * size.value))))
const colDone = computed(() => puzzle.value.cols.map((clues, x) => lineDone(clues, Array.from({ length: size.value }, (_, y) => marks.value[y * size.value + x]))))
const total = computed(() => puzzle.value.solution.filter(Boolean).length)

function cellLabel(index: number): string {
  const state = marks.value[index] === 1
    ? 'filled'
    : marks.value[index] === 2
      ? 'crossed'
      : 'empty'
  return t('components.pc.Picross.cell', {
    x: (index % size.value) + 1,
    y: Math.floor(index / size.value) + 1,
    state: t(`components.pc.Picross.${state}`),
  })
}

/** Heavier lines every five cells, to read big grids. */
function cellEdge(index: number): string {
  const x = index % size.value
  const y = Math.floor(index / size.value)
  return [
    (x + 1) % 5 === 0 && x < size.value - 1
      ? 'border-r-2 border-r-gray-500'
      : 'border-r border-r-gray-300 dark:border-r-gray-600',
    (y + 1) % 5 === 0 && y < size.value - 1
      ? 'border-b-2 border-b-gray-500'
      : 'border-b border-b-gray-300 dark:border-b-gray-600',
  ].join(' ')
}
</script>

<template>
  <div class="tiny-scrollbar h-full min-h-0 flex flex-col items-center gap-2 overflow-auto bg-gray-100 p-2 dark:bg-gray-800">
    <PcGameLevelPicker game="picross" :model-value="level" :labels="levelLabels" class="max-w-md shrink-0" @update:model-value="start" />

    <div ref="wrap" class="w-full flex flex-col items-center">
      <div
        class="grid touch-none select-none"
        :style="{ gridTemplateColumns: `${clueWidth}px repeat(${size}, ${cell}px)`, gridTemplateRows: `${clueHeight}px repeat(${size}, ${cell}px)`, fontSize: `${font}px` }"
        role="grid"
        tabindex="0"
        :aria-label="t('components.pc.Picross.grid')"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp"
        @contextmenu.prevent
        @keydown="onKeydown"
      >
        <div />
        <div
          v-for="(clues, x) in puzzle.cols"
          :key="`c${x}`"
          class="flex flex-col items-center justify-end pb-0.5 font-bold leading-tight tabular-nums"
          :class="colDone[x] ? 'text-gray-400 dark:text-gray-500' : 'text-gray-900 dark:text-gray-100'"
        >
          <span v-for="(n, i) in clues" :key="i">{{ n }}</span>
        </div>
        <template v-for="(clues, y) in puzzle.rows" :key="`r${y}`">
          <div
            class="flex items-center justify-end gap-1 pr-1.5 font-bold tabular-nums"
            :class="rowDone[y] ? 'text-gray-400 dark:text-gray-500' : 'text-gray-900 dark:text-gray-100'"
          >
            <span v-for="(n, i) in clues" :key="i">{{ n }}</span>
          </div>
          <div
            v-for="x in size"
            :key="`${y}-${x}`"
            :data-cell="y * size + x - 1"
            class="flex items-center justify-center bg-white dark:bg-gray-900"
            :class="[cellEdge(y * size + x - 1), cursor === y * size + x - 1 ? 'outline-2 outline-blue-500 -outline-offset-2' : '', y === 0 ? 'border-t border-t-gray-500' : '', x === 1 ? 'border-l border-l-gray-500' : '']"
            role="gridcell"
            :aria-label="cellLabel(y * size + x - 1)"
          >
            <span v-if="marks[y * size + x - 1] === 1" class="h-full w-full bg-indigo-600 dark:bg-indigo-400" aria-hidden="true" />
            <span v-else-if="marks[y * size + x - 1] === 2" class="i-carbon:close h-3/5 w-3/5 text-gray-400" aria-hidden="true" />
          </div>
        </template>
      </div>
    </div>

    <div class="max-w-md w-full flex items-center gap-3">
      <UiButton
        class="min-w-0 flex-1"
        variant="tonal"
        tone="brand"
        native-type="button"
        role="switch"
        aria-keyshortcuts="T"
        :aria-checked="tool === 2"
        :aria-label="t('components.pc.Picross.toggleLabel', { mode: toolLabel })"
        @click="toggleTool"
      >
        <span :class="tool === 1 ? 'i-mdi:square' : 'i-carbon:close'" class="h-5 w-5 shrink-0" aria-hidden="true" />
        <span class="truncate">{{ t('components.pc.Picross.mode', { mode: toolLabel }) }}</span>
        <kbd class="hidden rounded bg-white/60 px-1 text-xs font-mono sm:inline dark:bg-black/30">T</kbd>
      </UiButton>
      <span class="shrink-0 text-xs text-gray-600 tabular-nums dark:text-gray-300">{{ t('components.pc.Picross.count', { n: filledCount, total }) }}</span>
    </div>

    <div class="min-h-6 text-center text-sm" role="status">
      <template v-if="boxes">
        <p class="m-0 font-semibold">
          {{ t('components.pc.Picross.won') }}
        </p>
        <PcGameReward game="picross" :boxes="boxes" />
      </template>
      <p v-else-if="!filledCount" class="m-0 text-gray-600 dark:text-gray-300">
        {{ t('components.pc.Picross.hint') }}
      </p>
    </div>

    <div class="mt-auto max-w-md w-full flex items-center justify-between gap-2 border-t border-gray-300 pt-2 dark:border-gray-600">
      <UiButton variant="ghost" tone="danger" native-type="button" :disabled="won || !filledCount" @click="onClear">
        <span class="i-carbon:trash-can h-4 w-4" aria-hidden="true" />
        {{ confirming ? t('components.pc.Picross.clearConfirm') : t('components.pc.Picross.clear') }}
      </UiButton>
      <UiButton variant="outline" tone="brand" native-type="button" @click="start()">
        {{ t('components.pc.Picross.next') }}
      </UiButton>
    </div>
  </div>
</template>
