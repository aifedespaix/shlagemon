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
const helpOpen = ref(false)
const help = computed(() => [1, 2, 3].map(n => t(`components.pc.Picross.help.${n}`)))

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
}

function toggleTool() {
  tool.value = tool.value === 1
    ? 2
    : 1
}

/** Footer button: wipe the grid, or deal a new one after a win. */
function onRestart() {
  if (won.value) {
    start()
    return
  }
  marks.value = marks.value.map(() => 0)
}

/* ---------- Sizes ---------- */

const rowDepth = computed(() => Math.max(...puzzle.value.rows.map(r => r.length)))
const colDepth = computed(() => Math.max(...puzzle.value.cols.map(c => c.length)))
/** Cell size so that clues and grid fill the play area, never more. */
function fit(width: number, height: number) {
  const max = size.value <= 5
    ? 56
    : 36
  let c = max
  for (let i = 0; i < 4; i++) {
    const font = Math.max(9, c * 0.45)
    const clueW = rowDepth.value * font * 1.2 + 8
    const clueH = colDepth.value * font * 1.2 + 6
    c = Math.max(14, Math.min(max, Math.floor((width - clueW - 4) / size.value), Math.floor((height - clueH - 4) / size.value)))
  }
  const f = Math.max(9, Math.round(c * 0.45))
  return {
    cell: c,
    font: f,
    clueWidth: Math.round(rowDepth.value * f * 1.2 + 8),
    clueHeight: Math.round(colDepth.value * f * 1.2 + 6),
  }
}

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
  <PcGameShell
    v-model:help-open="helpOpen"
    game="picross"
    :title="t('components.pc.Screen.apps.picross')"
    :level="level"
    :labels="levelLabels"
    :help="help"
    :dirty="filledCount > 0 && !won"
    :outcome="won ? 'won' : null"
    :outcome-text="t('components.pc.Picross.won')"
    :boxes="boxes"
    :restart-label="t('components.pc.Picross.clear')"
    @update:level="start"
    @restart="onRestart"
  >
    <template #default="{ width, height }">
      <div
        class="grid touch-none select-none"
        :style="(() => { const f = fit(width, height); return { gridTemplateColumns: `${f.clueWidth}px repeat(${size}, ${f.cell}px)`, gridTemplateRows: `${f.clueHeight}px repeat(${size}, ${f.cell}px)`, fontSize: `${f.font}px` } })()"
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
            <span v-if="marks[y * size + x - 1] === 1" class="h-full w-full bg-indigo-700 dark:bg-indigo-300" aria-hidden="true" />
            <span v-else-if="marks[y * size + x - 1] === 2" class="i-carbon:close h-3/5 w-3/5 text-gray-500 dark:text-gray-400" aria-hidden="true" />
          </div>
        </template>
      </div>
    </template>

    <template #controls>
      <div class="grid grid-cols-2 gap-1.5" role="radiogroup" :aria-label="t('components.pc.Picross.tool')" aria-keyshortcuts="T">
        <button
          v-for="m in [1, 2]"
          :key="m"
          type="button"
          role="radio"
          :aria-checked="tool === m"
          class="h-12 flex items-center justify-center gap-2 border-2 rounded-lg text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-blue-500"
          :class="tool === m
            ? 'border-blue-700 bg-blue-700 text-white'
            : 'border-gray-300 bg-white text-gray-800 hover:bg-gray-100 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:hover:bg-gray-600'"
          @click="tool = m as 1 | 2"
        >
          <span :class="m === 1 ? 'i-mdi:square' : 'i-carbon:close'" class="h-5 w-5" aria-hidden="true" />
          {{ t(m === 1 ? 'components.pc.Picross.fill' : 'components.pc.Picross.cross') }}
        </button>
      </div>
    </template>

    <template #actions>
      <span class="text-sm font-bold tabular-nums">{{ t('components.pc.Picross.count', { n: filledCount, total }) }}</span>
    </template>
  </PcGameShell>
</template>
