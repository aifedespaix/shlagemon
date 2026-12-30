<script setup lang="ts">
import type { PcGameLevel } from '~/data/pc/games'
import type { Direction, RicochetPuzzle } from '~/utils/ricochet'
import { DIRECTIONS, useDirectionKeys } from '~/composables/useDirectionKeys'
import { generatePuzzle, isSolved, moveRobot } from '~/utils/ricochet'
import { hashSeed } from '~/utils/seededRandom'

/**
 * "Ricochet Robots": robots slide until something stops them. Pick a robot
 * (tap it, or its number below the board), then send it with the arrows, a
 * swipe, a tap on the board or the keyboard. Bring the first robot (the star)
 * onto the target within the moves allowed. Three levels pay loot boxes once
 * a day each.
 */
const { t } = useI18n()
const games = usePcGamesStore()
const sfx = usePcSfx()
const reducedMotion = useReducedMotion()

const level = ref<PcGameLevel>(1)
const puzzle = ref<RicochetPuzzle>(generatePuzzle(1, hashSeed('ricochet', Date.now())))
const robots = ref<number[]>([...puzzle.value.robots])
const history = ref<number[][]>([])
const selected = ref(0)
const boxes = ref<string[] | null>(null)
const helpOpen = ref(false)

const board = computed(() => puzzle.value.board)
const size = computed(() => board.value.size)
const moves = computed(() => history.value.length)
const reached = computed(() => isSolved(board.value, robots.value))
const won = computed(() => reached.value && moves.value <= puzzle.value.par)
const tooLong = computed(() => reached.value && !won.value)

/** One colour AND one number per robot: readable without telling hues apart. */
const colors = [
  'bg-rose-600 text-white',
  'bg-sky-700 text-white',
  'bg-emerald-700 text-white',
  'bg-amber-500 text-gray-900',
] as const
const levelLabels = computed(() => ({
  1: t('components.pc.Ricochet.levels.1'),
  2: t('components.pc.Ricochet.levels.2'),
  3: t('components.pc.Ricochet.levels.3'),
}) as Record<PcGameLevel, string>)

function start(next: PcGameLevel = level.value) {
  level.value = next
  puzzle.value = generatePuzzle(next, hashSeed('ricochet', next, Date.now(), Math.random()))
  robots.value = [...puzzle.value.robots]
  history.value = []
  selected.value = 0
  boxes.value = null
}

function reset() {
  robots.value = [...puzzle.value.robots]
  history.value = []
  selected.value = 0
  boxes.value = null
}

/** Footer button: replay the same board, or deal a new one after a win. */
function restart() {
  if (won.value)
    start()
  else
    reset()
}

function undo() {
  if (won.value)
    return
  const previous = history.value.pop()
  if (previous)
    robots.value = previous
}

function select(robot: number) {
  selected.value = robot
  sfx.play('gTap')
}

function move(dir: Direction) {
  if (won.value || helpOpen.value)
    return
  const next = moveRobot(board.value, robots.value, selected.value, dir)
  if (next[selected.value] === robots.value[selected.value]) {
    sfx.play('gWrong')
    navigator.vibrate?.(15)
    return
  }
  history.value.push(robots.value)
  robots.value = next
  if (won.value) {
    sfx.play('gWin')
    boxes.value = games.winGame('ricochet', level.value)
  }
  else {
    sfx.play('gSlide')
  }
}

/** Tap on a cell: select the robot on it, or send the selected robot that way. */
function onCell(cell: number) {
  const robot = robots.value.indexOf(cell)
  if (robot !== -1) {
    select(robot)
    return
  }
  const from = robots.value[selected.value]
  const dx = (cell % size.value) - (from % size.value)
  const dy = Math.floor(cell / size.value) - Math.floor(from / size.value)
  move(Math.abs(dx) >= Math.abs(dy)
    ? (dx > 0
        ? 1
        : 3)
    : (dy > 0
        ? 2
        : 0))
}

const active = computed(() => !won.value && !helpOpen.value)

/** Where the selected robot would stop, in each direction it can go. */
const landings = computed(() => won.value
  ? []
  : ([0, 1, 2, 3] as Direction[])
      .map(dir => moveRobot(board.value, robots.value, selected.value, dir)[selected.value])
      .filter(cell => cell !== robots.value[selected.value]))
useDirectionKeys(dir => move(DIRECTIONS.indexOf(dir) as Direction), { enabled: active })
useEventListener('keydown', (event: KeyboardEvent) => {
  if (!active.value || event.altKey)
    return
  const n = Number(event.key)
  if (n >= 1 && n <= robots.value.length) {
    select(n - 1)
  }
  else if (event.key === ' ') {
    event.preventDefault()
    select((selected.value + 1) % robots.value.length)
  }
})
useUndoKeys(undo, active)
const shortcuts = computed(() => [
  {
    keys: '← ↑ → ↓ · ZQSD',
    label: t('components.pc.Ricochet.keyMove'),
  },
  {
    keys: `1-${robots.value.length} · Space`,
    label: t('components.pc.Ricochet.pick'),
  },
  {
    keys: 'U · Ctrl+Z',
    label: t('components.pc.Ricochet.undo'),
  },
])

/* Swipe on the board sends the selected robot. */
const boardEl = ref<HTMLElement | null>(null)
useSwipe(boardEl, {
  threshold: 28,
  onSwipeEnd: (_e, dir) => {
    if (dir !== 'none')
      move(DIRECTIONS.indexOf(dir as 'up') as Direction)
  },
})

function wallClasses(cell: number): string[] {
  const { east, south, size: n } = board.value
  const x = cell % n
  const y = Math.floor(cell / n)
  return [
    east[cell] && x < n - 1
      ? 'border-r-4 border-r-gray-900 dark:border-r-gray-100'
      : 'border-r border-r-gray-300 dark:border-r-gray-600',
    south[cell] && y < n - 1
      ? 'border-b-4 border-b-gray-900 dark:border-b-gray-100'
      : 'border-b border-b-gray-300 dark:border-b-gray-600',
  ]
}

function spot(cell: number) {
  const n = size.value
  return {
    left: `${(cell % n) * 100 / n}%`,
    top: `${Math.floor(cell / n) * 100 / n}%`,
    width: `${100 / n}%`,
    height: `${100 / n}%`,
  }
}

const outcome = computed(() => won.value
  ? 'won'
  : tooLong.value ? 'lost' : null)
const outcomeText = computed(() => {
  if (won.value) {
    return moves.value === puzzle.value.optimal
      ? t('components.pc.Ricochet.perfect', { n: moves.value })
      : t('components.pc.Ricochet.won', { n: moves.value, best: puzzle.value.optimal })
  }
  return t('components.pc.Ricochet.tooLong', { n: moves.value, par: puzzle.value.par })
})
const help = computed(() => [1, 2, 3].map(n => t(`components.pc.Ricochet.help.${n}`)))
</script>

<template>
  <PcGameShell
    v-model:help-open="helpOpen"
    game="ricochet"
    :title="t('components.pc.Screen.apps.ricochet')"
    :level="level"
    :labels="levelLabels"
    :help="help"
    :dirty="moves > 0"
    :outcome="outcome"
    :outcome-text="outcomeText"
    :boxes="boxes"
    :shortcuts="shortcuts"
    :restart-label="won ? undefined : t('components.pc.Ricochet.reset')"
    @update:level="start"
    @restart="restart"
  >
    <template #default="{ width, height }">
      <div
        ref="boardEl"
        class="relative select-none border-4 border-gray-900 bg-white dark:border-gray-100 dark:bg-gray-900"
        :style="{ width: `${Math.max(120, Math.min(width, height))}px`, height: `${Math.max(120, Math.min(width, height))}px`, touchAction: 'none' }"
        role="group"
        :aria-label="t('components.pc.Ricochet.board')"
      >
        <div class="grid h-full w-full" :style="{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${size}, minmax(0, 1fr))` }">
          <div
            v-for="cell in size * size"
            :key="cell"
            class="min-h-0 min-w-0"
            :class="[wallClasses(cell - 1), cell - 1 === board.target ? 'bg-rose-100 dark:bg-rose-950' : '']"
            @click="onCell(cell - 1)"
          />
        </div>
        <div class="pointer-events-none absolute flex items-center justify-center" :style="spot(board.target)" aria-hidden="true">
          <span class="i-mdi:target h-[88%] w-[88%] text-rose-600 dark:text-rose-400" />
        </div>
        <div
          v-for="cell in landings"
          :key="`to-${cell}`"
          data-landing
          class="pointer-events-none absolute flex items-center justify-center"
          :style="spot(cell)"
          aria-hidden="true"
        >
          <span class="h-2/5 w-2/5 rounded-full opacity-55" :class="colors[selected]" />
        </div>
        <button
          v-for="(cell, i) in robots"
          :key="i"
          type="button"
          class="absolute p-0 focus-visible:outline-none"
          :class="[reducedMotion ? '' : 'transition-[left,top] duration-200 ease-out', selected === i ? 'z-2' : 'z-1']"
          :style="spot(cell)"
          :aria-label="t('components.pc.Ricochet.robot', { n: i + 1, target: i === 0 ? t('components.pc.Ricochet.main') : '' })"
          :aria-pressed="selected === i"
          @click.stop="select(i)"
        >
          <span
            class="absolute flex items-center justify-center rounded-full text-xs font-black ring-2 ring-gray-900 transition-transform"
            :class="[colors[i], selected === i ? 'inset-[2%] ring-4 ring-offset-2 ring-offset-white dark:ring-white dark:ring-offset-gray-900' : 'inset-[14%] opacity-90']"
          >
            <span v-if="i === 0" class="i-mdi:star h-4/5 w-4/5" aria-hidden="true" />
            <span v-else aria-hidden="true">{{ i + 1 }}</span>
          </span>
        </button>
      </div>
    </template>

    <template #controls>
      <div class="flex flex-col gap-1.5">
        <div class="grid gap-1.5" :style="{ gridTemplateColumns: `repeat(${robots.length}, minmax(0, 1fr))` }" role="radiogroup" :aria-label="t('components.pc.Ricochet.pick')">
          <button
            v-for="(_, i) in robots"
            :key="i"
            type="button"
            role="radio"
            :aria-checked="selected === i"
            class="h-11 flex items-center justify-center gap-2 border-2 rounded-lg px-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-blue-500"
            :class="selected === i
              ? 'border-blue-700 bg-blue-50 text-blue-900 dark:bg-blue-950 dark:text-blue-100'
              : 'border-gray-300 bg-white text-gray-800 hover:bg-gray-100 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:hover:bg-gray-600'"
            :aria-label="t('components.pc.Ricochet.robot', { n: i + 1, target: i === 0 ? t('components.pc.Ricochet.main') : '' })"
            @click="select(i)"
          >
            <span class="h-7 w-7 flex items-center justify-center rounded-full ring-2 ring-gray-900 dark:ring-white" :class="colors[i]" aria-hidden="true">
              <span v-if="i === 0" class="i-mdi:star h-5 w-5" />
              <span v-else class="text-sm font-black">{{ i + 1 }}</span>
            </span>
            <span class="hidden min-[400px]:inline">{{ i === 0 ? t('components.pc.Ricochet.star') : t('components.pc.Ricochet.helper') }}</span>
          </button>
        </div>
        <PcDPad row :hint="false" :disabled="won || helpOpen" @move="move(DIRECTIONS.indexOf($event) as Direction)" />
      </div>
    </template>

    <template #actions>
      <UiButton variant="outline" tone="neutral" size="md" native-type="button" class="h-11" :disabled="!moves || won" @click="undo">
        <span class="i-carbon:undo mr-1 h-5 w-5 shrink-0" aria-hidden="true" />
        {{ t('components.pc.Ricochet.undo') }}
      </UiButton>
      <span class="flex-1 text-center text-sm font-bold tabular-nums">{{ t('components.pc.Ricochet.counter', { n: moves, par: puzzle.par }) }}</span>
    </template>
  </PcGameShell>
</template>
