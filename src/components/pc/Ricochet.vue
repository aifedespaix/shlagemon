<script setup lang="ts">
import type { PcGameLevel } from '~/data/pc/games'
import type { Direction, RicochetPuzzle } from '~/utils/ricochet'
import { generatePuzzle, isSolved, moveRobot } from '~/utils/ricochet'
import { hashSeed } from '~/utils/seededRandom'

/**
 * "Ricochet Robots": robots slide until something stops them. Select a robot
 * (tap it), then tap anywhere on the board, use the arrows or the keyboard to
 * send it that way. Bring the first robot (the star) on the target within the
 * moves allowed. Three levels pay loot boxes once a day each.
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

const board = computed(() => puzzle.value.board)
const size = computed(() => board.value.size)
const moves = computed(() => history.value.length)
const reached = computed(() => isSolved(board.value, robots.value))
const won = computed(() => reached.value && moves.value <= puzzle.value.par)
const tooLong = computed(() => reached.value && !won.value)

const colors = [
  'bg-rose-500',
  'bg-sky-500',
  'bg-emerald-500',
  'bg-amber-400',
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
  if (won.value)
    return
  robots.value = [...puzzle.value.robots]
  history.value = []
  selected.value = 0
}

function undo() {
  if (won.value)
    return
  const previous = history.value.pop()
  if (previous)
    robots.value = previous
}

function move(dir: Direction) {
  if (won.value)
    return
  const next = moveRobot(board.value, robots.value, selected.value, dir)
  if (next[selected.value] === robots.value[selected.value]) {
    sfx.play('gWrong')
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
    selected.value = robot
    sfx.play('gTap')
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

const arrows: Record<string, Direction> = {
  ArrowUp: 0,
  ArrowRight: 1,
  ArrowDown: 2,
  ArrowLeft: 3,
}
function onKeydown(event: KeyboardEvent) {
  const dir = arrows[event.key]
  if (dir !== undefined) {
    event.preventDefault()
    move(dir)
    return
  }
  const n = Number(event.key)
  if (n >= 1 && n <= robots.value.length)
    selected.value = n - 1
}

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

const arrowButtons: { dir: Direction, icon: string, key: string }[] = [
  { dir: 3, icon: 'i-carbon:arrow-left', key: 'left' },
  { dir: 0, icon: 'i-carbon:arrow-up', key: 'up' },
  { dir: 2, icon: 'i-carbon:arrow-down', key: 'down' },
  { dir: 1, icon: 'i-carbon:arrow-right', key: 'right' },
]
</script>

<template>
  <div class="tiny-scrollbar h-full min-h-0 flex flex-col items-center gap-2 overflow-auto bg-gray-100 p-2 dark:bg-gray-800" @keydown="onKeydown">
    <PcGameLevelPicker
      game="ricochet"
      :model-value="level"
      :labels="levelLabels"
      class="max-w-[19rem] shrink-0"
      @update:model-value="start"
    />

    <div class="max-w-[19rem] w-full flex flex-wrap items-center justify-between gap-x-3 text-sm">
      <span class="font-bold tabular-nums">{{ t('components.pc.Ricochet.moves', { n: moves }) }}</span>
      <span class="text-gray-600 dark:text-gray-300">{{ t('components.pc.Ricochet.goal', { n: puzzle.par }) }}</span>
    </div>

    <div
      class="relative aspect-square max-w-[19rem] w-full select-none border-4 border-gray-900 bg-white dark:border-gray-100 dark:bg-gray-900"
      role="group"
      :aria-label="t('components.pc.Ricochet.board')"
    >
      <div class="grid h-full w-full" :style="{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }">
        <div
          v-for="cell in size * size"
          :key="cell"
          class="min-h-0 min-w-0"
          :class="wallClasses(cell - 1)"
          @click="onCell(cell - 1)"
        />
      </div>
      <div class="pointer-events-none absolute flex items-center justify-center" :style="spot(board.target)" aria-hidden="true">
        <span class="i-mdi:target h-3/4 w-3/4 text-rose-600" />
      </div>
      <button
        v-for="(cell, i) in robots"
        :key="i"
        type="button"
        class="absolute p-0 focus-visible:outline-none"
        :class="reducedMotion ? '' : 'transition-[left,top] duration-200 ease-out'"
        :style="spot(cell)"
        :aria-label="t('components.pc.Ricochet.robot', { n: i + 1, target: i === 0 ? t('components.pc.Ricochet.main') : '' })"
        :aria-pressed="selected === i"
        @click="onCell(cell)"
      >
        <span
          class="absolute inset-[12%] flex items-center justify-center rounded-full text-xs text-white font-black ring-2 ring-gray-900"
          :class="[colors[i], selected === i ? 'outline-3 outline-offset-1 outline-gray-900 dark:outline-white scale-110' : '']"
        >
          <span v-if="i === 0" class="i-mdi:star h-4/5 w-4/5 text-white" aria-hidden="true" />
          <span v-else class="text-gray-900" aria-hidden="true">{{ i + 1 }}</span>
        </span>
      </button>
    </div>

    <div class="max-w-[19rem] w-full flex flex-col gap-1.5">
      <div class="grid grid-cols-4 gap-1.5">
        <UiButton
          v-for="a in arrowButtons"
          :key="a.dir"
          variant="tonal"
          tone="neutral"
          native-type="button"
          block
          :aria-label="t(`components.pc.Ricochet.dir.${a.key}`)"
          :disabled="won"
          @click="move(a.dir)"
        >
          <span class="h-5 w-5" :class="a.icon" aria-hidden="true" />
        </UiButton>
      </div>
      <div class="flex items-center justify-between gap-1.5">
        <UiButton variant="outline" tone="neutral" size="sm" native-type="button" :disabled="!moves || won" @click="undo">
          {{ t('components.pc.Ricochet.undo') }}
        </UiButton>
        <UiButton variant="outline" tone="neutral" size="sm" native-type="button" :disabled="!moves || won" @click="reset">
          {{ t('components.pc.Ricochet.reset') }}
        </UiButton>
        <UiButton variant="outline" tone="brand" size="sm" native-type="button" @click="start()">
          {{ t('components.pc.Ricochet.next') }}
        </UiButton>
      </div>
    </div>

    <div class="min-h-6 text-center text-sm" role="status">
      <template v-if="won && boxes">
        <p class="m-0 font-semibold">
          {{ moves === puzzle.optimal ? t('components.pc.Ricochet.perfect', { n: moves }) : t('components.pc.Ricochet.won', { n: moves, best: puzzle.optimal }) }}
        </p>
        <PcGameReward game="ricochet" :boxes="boxes" />
      </template>
      <p v-else-if="tooLong" class="m-0 text-amber-700 font-semibold dark:text-amber-300">
        {{ t('components.pc.Ricochet.tooLong', { n: moves, par: puzzle.par }) }}
      </p>
      <p v-else-if="!moves" class="m-0 text-gray-600 dark:text-gray-300">
        {{ t('components.pc.Ricochet.hint') }}
      </p>
    </div>
  </div>
</template>
