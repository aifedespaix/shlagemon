<script setup lang="ts">
import type { PcGameLevel } from '~/data/pc/games'
import type { SudokuPuzzle } from '~/utils/sudoku'
import { freshSeed } from '~/utils/seededRandom'
import { conflicts, generateSudoku, isComplete, PEERS } from '~/utils/sudoku'

/**
 * Sudoku: every row, column and 3×3 box holds the digits 1 to 9 once. Pick a
 * cell, then a digit; the pencil writes small notes instead. Three levels pay
 * loot boxes once a day each.
 */
const { t } = useI18n()
const games = usePcGamesStore()
const sfx = usePcSfx()

const level = ref<PcGameLevel>(1)
const puzzle = shallowRef<SudokuPuzzle>(generateSudoku(1, freshSeed('sudoku')))
const grid = ref<number[]>([...puzzle.value.puzzle])
/** Notes of each cell, one bit per digit (bit 1 = digit 1). */
const notes = ref<number[]>(Array.from({ length: 81 }).fill(0))
const selected = ref(-1)
const pencil = ref(false)
const boxes = ref<string[] | null>(null)
const helpOpen = ref(false)
const help = computed(() => [1, 2, 3].map(n => t(`components.pc.Sudoku.help.${n}`)))
const dirty = computed(() => grid.value.some((v, i) => v !== puzzle.value.puzzle[i]) || notes.value.some(Boolean))

const won = computed(() => boxes.value !== null)
const clashes = computed(() => conflicts(grid.value))
const selectedDigit = computed(() => selected.value >= 0
  ? grid.value[selected.value]
  : 0)
const levelLabels = computed(() => ({
  1: t('components.pc.Sudoku.levels.1'),
  2: t('components.pc.Sudoku.levels.2'),
  3: t('components.pc.Sudoku.levels.3'),
}) as Record<PcGameLevel, string>)
const remaining = computed(() => Array.from({ length: 9 }, (_, i) => 9 - grid.value.filter(v => v === i + 1).length))

function start(next: PcGameLevel = level.value) {
  level.value = next
  puzzle.value = generateSudoku(next, freshSeed('sudoku', next))
  grid.value = [...puzzle.value.puzzle]
  notes.value = Array.from({ length: 81 }).fill(0)
  selected.value = -1
  boxes.value = null
}

const given = (i: number) => puzzle.value.puzzle[i] !== 0

function enter(digit: number) {
  const cell = selected.value
  if (won.value || cell < 0 || given(cell))
    return
  if (digit === 0) {
    grid.value[cell] = 0
    notes.value[cell] = 0
    return
  }
  if (pencil.value && !grid.value[cell]) {
    notes.value[cell] ^= 1 << digit
    return
  }
  grid.value[cell] = grid.value[cell] === digit
    ? 0
    : digit
  notes.value[cell] = 0
  if (grid.value[cell]) {
    // A digit placed clears the same note in its row, column and box.
    for (const p of PEERS[cell])
      notes.value[p] &= ~(1 << digit)
  }
  if (isComplete(grid.value)) {
    sfx.play('gWin')
    boxes.value = games.winGame('sudoku', level.value)
  }
  else {
    sfx.play(grid.value[cell] ? 'gTap' : 'gMark')
  }
}

/** Footer button: back to the given digits, or a new grid after a win. */
function onRestart() {
  if (won.value) {
    start()
    return
  }
  grid.value = [...puzzle.value.puzzle]
  notes.value = Array.from({ length: 81 }).fill(0) as number[]
  selected.value = -1
}

useEventListener('keydown', onKeydown)
function onKeydown(event: KeyboardEvent) {
  if (helpOpen.value || event.ctrlKey || event.metaKey || event.altKey)
    return
  if (/^[1-9]$/.test(event.key)) {
    enter(Number(event.key))
    return
  }
  if (event.key === 'Backspace' || event.key === 'Delete' || event.key === '0') {
    enter(0)
    return
  }
  if (event.key.toLowerCase() === 'p') {
    pencil.value = !pencil.value
    return
  }
  const move: Record<string, number> = {
    ArrowUp: -9,
    ArrowDown: 9,
    ArrowLeft: -1,
    ArrowRight: 1,
  }
  const delta = move[event.key]
  if (delta === undefined)
    return
  event.preventDefault()
  const from = selected.value < 0
    ? 0
    : selected.value
  const next = from + delta
  const sameRow = Math.floor(next / 9) === Math.floor(from / 9)
  if (next >= 0 && next < 81 && (Math.abs(delta) === 9 || sameRow))
    selected.value = next
}

function related(i: number): boolean {
  const s = selected.value
  return s >= 0 && s !== i && PEERS[s].includes(i)
}

function edge(i: number): string {
  const x = i % 9
  const y = Math.floor(i / 9)
  return [
    x % 3 === 2 && x < 8
      ? 'border-r-2 border-r-gray-700 dark:border-r-gray-300'
      : 'border-r border-r-gray-300 dark:border-r-gray-600',
    y % 3 === 2 && y < 8
      ? 'border-b-2 border-b-gray-700 dark:border-b-gray-300'
      : 'border-b border-b-gray-300 dark:border-b-gray-600',
  ].join(' ')
}

function label(i: number): string {
  const v = grid.value[i]
  return t('components.pc.Sudoku.cell', {
    x: (i % 9) + 1,
    y: Math.floor(i / 9) + 1,
    value: v
      ? String(v)
      : t('components.pc.Sudoku.empty'),
  }) + (given(i)
    ? `, ${t('components.pc.Sudoku.given')}`
    : '')
}
</script>

<template>
  <PcGameShell
    v-model:help-open="helpOpen"
    game="sudoku"
    :title="t('components.pc.Screen.apps.sudoku')"
    :level="level"
    :labels="levelLabels"
    :help="help"
    :dirty="dirty && !won"
    :outcome="won ? 'won' : null"
    :outcome-text="t('components.pc.Sudoku.won')"
    :boxes="boxes"
    @update:level="start"
    @restart="onRestart"
  >
    <template #default="{ width, height }">
      <div
        class="grid select-none border-2 border-gray-700 bg-white dark:border-gray-300 dark:bg-gray-900"
        :style="{ width: `${Math.min(width, height)}px`, height: `${Math.min(width, height)}px`, gridTemplateColumns: 'repeat(9, minmax(0, 1fr))', gridTemplateRows: 'repeat(9, minmax(0, 1fr))', fontSize: `${Math.max(14, Math.min(width, height) / 9 * 0.55)}px` }"
        role="grid"
        :aria-label="t('components.pc.Sudoku.grid')"
      >
        <button
          v-for="(v, i) in grid"
          :key="i"
          type="button"
          role="gridcell"
          class="relative size-full min-h-0 min-w-0 flex items-center justify-center overflow-hidden p-0 font-bold leading-none focus-visible:outline-2 focus-visible:outline-blue-500 focus-visible:-outline-offset-2"
          :class="[
            edge(i),
            selected === i ? 'bg-blue-200 dark:bg-blue-900' : related(i) ? 'bg-blue-50 dark:bg-gray-800' : v && v === selectedDigit ? 'bg-blue-100 dark:bg-blue-950' : '',
            clashes.has(i) ? 'text-red-700 bg-red-100 dark:text-red-300 dark:bg-red-950' : given(i) ? 'text-gray-900 dark:text-gray-100' : 'text-blue-700 dark:text-sky-300 font-semibold',
          ]"
          :style="{ touchAction: 'manipulation' }"
          :aria-label="label(i)"
          :aria-selected="selected === i"
          @click="selected = i"
        >
          <span v-if="v">{{ v }}</span>
          <span v-else-if="notes[i]" class="grid grid-cols-3 h-full w-full text-[0.45em] text-gray-600 font-medium leading-none dark:text-gray-300" aria-hidden="true">
            <span v-for="d in 9" :key="d" class="flex items-center justify-center">{{ notes[i] & (1 << d) ? d : '' }}</span>
          </span>
        </button>
      </div>
    </template>

    <template #controls>
      <div class="grid grid-cols-9 gap-1">
        <button
          v-for="d in 9"
          :key="d"
          type="button"
          class="h-12 flex items-center justify-center border-2 rounded-lg text-lg font-bold transition-colors disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-blue-500"
          :class="pencil
            ? 'border-gray-400 bg-gray-100 text-gray-800 dark:border-gray-500 dark:bg-gray-700 dark:text-gray-100'
            : 'border-blue-700 bg-blue-700 text-white active:bg-blue-800'"
          :disabled="won || remaining[d - 1] <= 0"
          :aria-label="t('components.pc.Sudoku.digit', { n: d })"
          :style="{ touchAction: 'manipulation' }"
          @click="enter(d)"
        >
          {{ d }}
        </button>
      </div>
    </template>

    <template #actions>
      <UiButton
        :variant="pencil ? 'plain' : 'outline'"
        tone="brand"
        size="md"
        native-type="button"
        class="h-11"
        :aria-pressed="pencil"
        @click="pencil = !pencil"
      >
        <span class="i-mdi:pencil mr-1 h-5 w-5" aria-hidden="true" />
        {{ t('components.pc.Sudoku.pencil') }}
      </UiButton>
      <UiButton variant="outline" tone="neutral" size="md" native-type="button" class="h-11" :disabled="won" :aria-label="t('components.pc.Sudoku.erase')" @click="enter(0)">
        <span class="i-carbon:erase h-5 w-5" aria-hidden="true" />
      </UiButton>
    </template>
  </PcGameShell>
</template>
