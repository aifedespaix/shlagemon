<script setup lang="ts">
import type { PcGameLevel } from '~/data/pc/games'
import type { LightsPuzzle } from '~/utils/lightsOut'
import { generateLights, isDark, press } from '~/utils/lightsOut'
import { freshSeed } from '~/utils/seededRandom'

/**
 * "Éteins-tout" (Lights Out): pressing a lamp flips it and its four
 * neighbours. Switch every lamp off. Three levels pay loot boxes once a day each.
 */
const { t } = useI18n()
const games = usePcGamesStore()
const sfx = usePcSfx()

const level = ref<PcGameLevel>(1)
const puzzle = shallowRef<LightsPuzzle>(generateLights(1, freshSeed('lights')))
const lights = ref<boolean[]>([...puzzle.value.lights])
/** Lamps pressed, to undo (pressing again flips the same lamps back). */
const history = ref<number[]>([])
const moves = computed(() => history.value.length)
const boxes = ref<string[] | null>(null)
const helpOpen = ref(false)
const help = computed(() => [1, 2, 3].map(n => t(`components.pc.LightsOut.help.${n}`)))

const size = computed(() => puzzle.value.size)
const won = computed(() => boxes.value !== null)
const lit = computed(() => lights.value.filter(Boolean).length)
const levelLabels = computed(() => ({
  1: t('components.pc.LightsOut.levels.1'),
  2: t('components.pc.LightsOut.levels.2'),
  3: t('components.pc.LightsOut.levels.3'),
}) as Record<PcGameLevel, string>)

function start(next: PcGameLevel = level.value) {
  level.value = next
  puzzle.value = generateLights(next, freshSeed('lights', next))
  restart()
}

function restart() {
  lights.value = [...puzzle.value.lights]
  history.value = []
  boxes.value = null
}

function toggle(index: number) {
  if (won.value)
    return
  lights.value = press(lights.value, size.value, index)
  history.value = [
    ...history.value.slice(-199),
    index,
  ]
  if (isDark(lights.value)) {
    sfx.play('gWin')
    boxes.value = games.winGame('lights', level.value)
  }
  else {
    sfx.play('gToggle')
  }
}

function undo() {
  const last = history.value.at(-1)
  if (won.value || last === undefined)
    return
  history.value = history.value.slice(0, -1)
  lights.value = press(lights.value, size.value, last)
  sfx.play('gToggle')
}

/* Keyboard: arrows move between lamps, Enter or Space presses (native button). */
const boardEl = ref<HTMLElement | null>(null)
const focusIndex = ref(0)
const active = computed(() => !won.value && !helpOpen.value)
// A new board starts again from its first lamp.
watch(puzzle, () => (focusIndex.value = 0))
useDirectionKeys((dir) => {
  const lamps = boardEl.value?.querySelectorAll<HTMLElement>('button')
  if (!lamps)
    return
  const focused = boardEl.value!.contains(document.activeElement)
  if (focused) {
    const n = size.value
    const x = focusIndex.value % n + (dir === 'right'
      ? 1
      : dir === 'left'
        ? -1
        : 0)
    const y = Math.floor(focusIndex.value / n) + (dir === 'down'
      ? 1
      : dir === 'up'
        ? -1
        : 0)
    focusIndex.value = Math.min(n - 1, Math.max(0, y)) * n + Math.min(n - 1, Math.max(0, x))
  }
  lamps[focusIndex.value]?.focus()
}, { enabled: active, repeat: true })
useUndoKeys(undo, active)

const shortcuts = computed(() => [
  {
    keys: '← ↑ → ↓',
    label: t('components.pc.LightsOut.keyMove'),
  },
  {
    keys: 'Enter',
    label: t('components.pc.LightsOut.keyPress'),
  },
  {
    keys: 'U · Ctrl+Z',
    label: t('components.pc.LightsOut.undo'),
  },
])

function label(index: number): string {
  return t('components.pc.LightsOut.cell', {
    x: (index % size.value) + 1,
    y: Math.floor(index / size.value) + 1,
    state: t(lights.value[index] ? 'components.pc.LightsOut.on' : 'components.pc.LightsOut.off'),
  })
}
</script>

<template>
  <PcGameShell
    v-model:help-open="helpOpen"
    game="lights"
    :title="t('components.pc.Screen.apps.lights')"
    :level="level"
    :labels="levelLabels"
    :help="help"
    :dirty="moves > 0 && !won"
    :outcome="won ? 'won' : null"
    :outcome-text="t('components.pc.LightsOut.won', { n: moves })"
    :boxes="boxes"
    :shortcuts="shortcuts"
    @update:level="start"
    @restart="won ? start() : restart()"
  >
    <template #default="{ width, height }">
      <div
        ref="boardEl"
        class="grid gap-1.5 rounded-lg bg-gray-900 p-2"
        :style="{ width: `${Math.min(width, height)}px`, height: `${Math.min(width, height)}px`, gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${size}, minmax(0, 1fr))` }"
        role="group"
        :aria-label="t('components.pc.LightsOut.board')"
      >
        <button
          v-for="(on, i) in lights"
          :key="i"
          type="button"
          class="min-h-0 min-w-0 flex items-center justify-center rounded-md transition-colors duration-150 focus-visible:outline-3 focus-visible:outline-white"
          :class="on ? 'bg-amber-300 text-gray-900' : 'bg-gray-700 text-gray-400 hover:bg-gray-600'"
          :style="{ touchAction: 'manipulation' }"
          :aria-label="label(i)"
          :aria-pressed="on"
          :disabled="won"
          @focus="focusIndex = i"
          @click="toggle(i)"
        >
          <span :class="on ? 'i-mdi:lightbulb-on' : 'i-mdi:lightbulb-outline'" class="h-1/2 w-1/2" aria-hidden="true" />
        </button>
      </div>
    </template>

    <template #actions>
      <UiButton variant="outline" tone="neutral" size="md" native-type="button" class="h-11" :disabled="!moves || won" @click="undo">
        <span class="i-carbon:undo mr-1 h-5 w-5 shrink-0" aria-hidden="true" />
        {{ t('components.pc.LightsOut.undo') }}
      </UiButton>
      <span class="min-w-0 flex flex-col text-xs font-bold leading-tight tabular-nums">
        <span>{{ t('components.pc.LightsOut.moves', { n: moves }) }}</span>
        <span class="text-gray-700 font-normal dark:text-gray-300">{{ t('components.pc.LightsOut.lit', { n: lit }, lit) }}</span>
      </span>
    </template>
  </PcGameShell>
</template>
