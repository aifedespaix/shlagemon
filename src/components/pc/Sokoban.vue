<script setup lang="ts">
import type { PcGameLevel } from '~/data/pc/games'
import type { Dir, SokobanPuzzle, SokobanState } from '~/utils/sokoban'
import { freshSeed } from '~/utils/seededRandom'
import { generateSokoban, isSolved, move } from '~/utils/sokoban'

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
const history = ref<SokobanState[]>([])
const boxes = ref<string[] | null>(null)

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
  const previous = history.value.pop()
  if (previous && !won.value)
    state.value = previous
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
  history.value.push(state.value)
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
  walk(Math.abs(dx) >= Math.abs(dy)
    ? (dx > 0
        ? 1
        : 3)
    : (dy > 0
        ? 2
        : 0))
}

const keys: Record<string, Dir> = {
  ArrowUp: 0,
  ArrowRight: 1,
  ArrowDown: 2,
  ArrowLeft: 3,
}
function onKeydown(event: KeyboardEvent) {
  const dir = keys[event.key]
  if (dir !== undefined) {
    event.preventDefault()
    walk(dir)
  }
  else if (event.key.toLowerCase() === 'z' && (event.ctrlKey || event.metaKey)) {
    event.preventDefault()
    undo()
  }
}

const arrows: { dir: Dir, icon: string, key: string }[] = [
  { dir: 3, icon: 'i-carbon:arrow-left', key: 'left' },
  { dir: 0, icon: 'i-carbon:arrow-up', key: 'up' },
  { dir: 2, icon: 'i-carbon:arrow-down', key: 'down' },
  { dir: 1, icon: 'i-carbon:arrow-right', key: 'right' },
]
</script>

<template>
  <div class="tiny-scrollbar h-full min-h-0 flex flex-col items-center gap-2 overflow-auto bg-gray-100 p-2 dark:bg-gray-800" @keydown="onKeydown">
    <PcGameLevelPicker game="sokoban" :model-value="level" :labels="levelLabels" class="max-w-md shrink-0" @update:model-value="start" />

    <div class="max-w-[19rem] w-full flex items-center justify-between text-sm">
      <span class="font-bold tabular-nums">{{ t('components.pc.Sokoban.moves', { n: history.length }) }}</span>
      <span class="text-gray-600 tabular-nums dark:text-gray-300">{{ t('components.pc.Sokoban.placed', { n: placed, total: room.goals.length }) }}</span>
    </div>

    <div
      class="grid aspect-square max-w-[19rem] w-full select-none overflow-hidden rounded-lg bg-stone-300 dark:bg-stone-700"
      :style="{ gridTemplateColumns: `repeat(${room.width}, minmax(0, 1fr))` }"
      role="group"
      :aria-label="t('components.pc.Sokoban.board')"
    >
      <div
        v-for="(wall, i) in room.walls"
        :key="i"
        class="relative flex items-center justify-center"
        :class="wall ? 'bg-stone-700 dark:bg-stone-950' : 'border border-stone-400/50 dark:border-stone-600/60'"
        @click="onCell(i)"
      >
        <span v-if="room.goals.includes(i)" class="absolute inset-[30%] border-2 border-emerald-600 rounded-full dark:border-emerald-400" aria-hidden="true" />
        <span
          v-if="state.crates.includes(i)"
          class="absolute inset-[10%] flex items-center justify-center rounded-sm"
          :class="room.goals.includes(i) ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'"
          role="img"
          :aria-label="room.goals.includes(i) ? t('components.pc.Sokoban.crateDone') : t('components.pc.Sokoban.crate')"
        >
          <span class="i-mdi:package-variant-closed h-4/5 w-4/5" aria-hidden="true" />
        </span>
        <span
          v-if="state.player === i"
          class="absolute inset-[8%] flex items-center justify-center rounded-full bg-sky-500 text-white ring-2 ring-sky-900"
          role="img"
          :aria-label="t('components.pc.Sokoban.player')"
        >
          <span class="i-mdi:emoticon-poop h-4/5 w-4/5" aria-hidden="true" />
        </span>
      </div>
    </div>

    <div class="max-w-[19rem] w-full flex flex-col gap-1.5">
      <div class="grid grid-cols-4 gap-1.5">
        <UiButton
          v-for="a in arrows"
          :key="a.dir"
          variant="tonal"
          tone="neutral"
          native-type="button"
          block
          :aria-label="t(`components.pc.Sokoban.dir.${a.key}`)"
          :disabled="won"
          @click="walk(a.dir)"
        >
          <span class="h-5 w-5" :class="a.icon" aria-hidden="true" />
        </UiButton>
      </div>
      <div class="flex items-center justify-between gap-1.5">
        <UiButton variant="outline" tone="neutral" size="sm" native-type="button" :disabled="!history.length || won" @click="undo">
          {{ t('components.pc.Sokoban.undo') }}
        </UiButton>
        <UiButton variant="outline" tone="neutral" size="sm" native-type="button" :disabled="!history.length || won" @click="restart">
          {{ t('components.pc.Sokoban.restart') }}
        </UiButton>
        <UiButton variant="outline" tone="brand" size="sm" native-type="button" @click="start()">
          {{ t('components.pc.Sokoban.next') }}
        </UiButton>
      </div>
    </div>

    <div class="min-h-6 text-center text-sm" role="status">
      <template v-if="boxes">
        <p class="m-0 font-semibold">
          {{ t('components.pc.Sokoban.won', { n: history.length }) }}
        </p>
        <PcGameReward game="sokoban" :boxes="boxes" />
      </template>
      <p v-else-if="!history.length" class="m-0 text-gray-600 dark:text-gray-300">
        {{ t('components.pc.Sokoban.hint') }}
      </p>
    </div>
  </div>
</template>
