<script setup lang="ts">
import type { PcGameLevel } from '~/data/pc/games'
import type { Dir, SokobanPuzzle, SokobanState } from '~/utils/sokoban'
import { DIRECTIONS, useDirectionKeys } from '~/composables/useDirectionKeys'
import { freshSeed } from '~/utils/seededRandom'
import { generateSokoban, isSolved, move, pathTo } from '~/utils/sokoban'

/**
 * "Pousse-bouse" (Sokoban): push every crate onto a goal. You can only push,
 * never pull, so mind the corners: undo and restart are free. Tap beside the
 * player, use the arrows or the keyboard to walk. Three levels pay loot boxes
 * once a day each.
 */
const { t } = useI18n()
const games = usePcGamesStore()
const sfx = usePcSfx()

const level = ref<PcGameLevel>(1)
const puzzle = shallowRef<SokobanPuzzle>(generateSokoban(1, freshSeed('sokoban')))
const state = ref<SokobanState>(puzzle.value.start)
/** One entry per action: a walk across the room is undone in one go. */
const history = ref<{ state: SokobanState, steps: number }[]>([])
const steps = computed(() => history.value.reduce((sum, h) => sum + h.steps, 0))
const boxes = ref<string[] | null>(null)
const helpOpen = ref(false)

const room = computed(() => puzzle.value.room)
const won = computed(() => boxes.value !== null)
const placed = computed(() => state.value.crates.filter(c => room.value.goals.includes(c)).length)
const levelLabels = computed(() => ({
  1: t('components.pc.Sokoban.levels.1'),
  2: t('components.pc.Sokoban.levels.2'),
  3: t('components.pc.Sokoban.levels.3'),
}) as Record<PcGameLevel, string>)

function start(next: PcGameLevel = level.value) {
  level.value = next
  puzzle.value = generateSokoban(next, freshSeed('sokoban', next))
  restart()
}

function restart() {
  state.value = puzzle.value.start
  history.value = []
  boxes.value = null
}

function undo() {
  if (won.value)
    return
  const previous = history.value.pop()
  if (previous)
    state.value = previous.state
}

function walk(dir: Dir) {
  if (won.value)
    return
  const next = move(room.value, state.value, dir)
  if (!next) {
    sfx.play('gWrong')
    return
  }
  const pushed = next.crates.some((c, i) => c !== state.value.crates[i])
  history.value.push({ state: state.value, steps: 1 })
  state.value = next
  if (isSolved(room.value, next)) {
    sfx.play('gWin')
    boxes.value = games.winGame('sokoban', level.value)
  }
  else {
    sfx.play(pushed ? 'gPush' : 'gSlide')
  }
}

function onCell(cell: number) {
  const from = state.value.player
  const w = room.value.width
  const dx = (cell % w) - (from % w)
  const dy = Math.floor(cell / w) - Math.floor(from / w)
  if (!dx && !dy)
    return
  // A free cell further away: walk there, without pushing anything.
  const path = won.value
    ? null
    : pathTo(room.value, state.value, cell)
  if (path && path.length > 1) {
    history.value.push({ state: state.value, steps: path.length })
    state.value = { player: cell, crates: state.value.crates }
    sfx.play('gSlide')
    return
  }
  walk(Math.abs(dx) >= Math.abs(dy)
    ? (dx > 0
        ? 1
        : 3)
    : (dy > 0
        ? 2
        : 0))
}

useDirectionKeys(dir => walk(DIRECTIONS.indexOf(dir) as Dir), {
  enabled: () => !won.value && !helpOpen.value,
  repeat: true,
})
const help = computed(() => [1, 2, 3].map(n => t(`components.pc.Sokoban.help.${n}`)))
const active = computed(() => !won.value && !helpOpen.value)

/* Swipe on the room walks. */
const roomEl = ref<HTMLElement | null>(null)
useSwipe(roomEl, {
  threshold: 24,
  onSwipeEnd: (_e, dir) => {
    if (dir !== 'none')
      walk(DIRECTIONS.indexOf(dir as 'up') as Dir)
  },
})

useUndoKeys(undo, active)
const shortcuts = computed(() => [
  {
    keys: '← ↑ → ↓ · ZQSD',
    label: t('components.pc.Sokoban.keyMove'),
  },
  {
    keys: 'U · Ctrl+Z',
    label: t('components.pc.Sokoban.undo'),
  },
])

/** Square cells filling the play area. */
function cell(width: number, height: number) {
  return Math.max(16, Math.floor(Math.min(width / room.value.width, height / room.value.height)))
}
</script>

<template>
  <PcGameShell
    v-model:help-open="helpOpen"
    game="sokoban"
    :title="t('components.pc.Screen.apps.sokoban')"
    :level="level"
    :labels="levelLabels"
    :help="help"
    :dirty="history.length > 0 && !won"
    :outcome="won ? 'won' : null"
    :outcome-text="t('components.pc.Sokoban.won', { n: steps })"
    :boxes="boxes"
    :shortcuts="shortcuts"
    @update:level="start"
    @restart="won ? start() : restart()"
  >
    <template #default="{ width, height }">
      <div
        ref="roomEl"
        class="grid select-none overflow-hidden rounded-lg bg-stone-300 dark:bg-stone-700"
        :style="{ width: `${cell(width, height) * room.width}px`, height: `${cell(width, height) * room.height}px`, gridTemplateColumns: `repeat(${room.width}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${room.height}, minmax(0, 1fr))`, touchAction: 'none' }"
        role="group"
        :aria-label="t('components.pc.Sokoban.board')"
      >
        <div
          v-for="(wall, i) in room.walls"
          :key="i"
          class="relative min-h-0 min-w-0 flex items-center justify-center"
          :class="wall ? 'bg-stone-700 dark:bg-stone-950' : 'border border-stone-400/50 dark:border-stone-600/60'"
          @click="onCell(i)"
        >
          <span v-if="room.goals.includes(i)" class="absolute inset-[28%] border-[3px] border-emerald-700 rounded-full dark:border-emerald-400" aria-hidden="true" />
          <span
            v-if="state.crates.includes(i)"
            class="absolute inset-[8%] flex items-center justify-center rounded-sm"
            :class="room.goals.includes(i) ? 'bg-emerald-700 text-white' : 'bg-amber-600 text-white'"
            role="img"
            :aria-label="room.goals.includes(i) ? t('components.pc.Sokoban.crateDone') : t('components.pc.Sokoban.crate')"
          >
            <span :class="room.goals.includes(i) ? 'i-carbon:checkmark-filled' : 'i-mdi:package-variant-closed'" class="h-4/5 w-4/5" aria-hidden="true" />
          </span>
          <span
            v-if="state.player === i"
            class="absolute inset-[6%] flex items-center justify-center rounded-full bg-sky-600 text-white ring-2 ring-sky-950"
            role="img"
            :aria-label="t('components.pc.Sokoban.player')"
          >
            <span class="i-mdi:emoticon-poop h-4/5 w-4/5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </template>

    <template #controls>
      <PcDPad row repeat :hint="false" :disabled="!active" @move="walk(DIRECTIONS.indexOf($event) as Dir)" />
    </template>

    <template #actions>
      <UiButton variant="outline" tone="neutral" size="md" native-type="button" class="h-11" :disabled="!history.length || won" @click="undo">
        <span class="i-carbon:undo mr-1 h-5 w-5 shrink-0" aria-hidden="true" />
        {{ t('components.pc.Sokoban.undo') }}
      </UiButton>
      <span class="min-w-0 flex flex-col text-xs font-bold leading-tight tabular-nums">
        <span>{{ t('components.pc.Sokoban.placed', { n: placed, total: room.goals.length }) }}</span>
        <span class="text-gray-700 font-normal dark:text-gray-300">{{ t('components.pc.Sokoban.moves', { n: steps }, steps) }}</span>
      </span>
    </template>
  </PcGameShell>
</template>
