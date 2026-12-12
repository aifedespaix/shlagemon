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
const moves = ref(0)
const boxes = ref<string[] | null>(null)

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
  moves.value = 0
  boxes.value = null
}

function toggle(index: number) {
  if (won.value)
    return
  lights.value = press(lights.value, size.value, index)
  moves.value++
  if (isDark(lights.value)) {
    sfx.play('gWin')
    boxes.value = games.winGame('lights', level.value)
  }
  else {
    sfx.play('gToggle')
  }
}

function label(index: number): string {
  return t('components.pc.LightsOut.cell', {
    x: (index % size.value) + 1,
    y: Math.floor(index / size.value) + 1,
    state: t(lights.value[index] ? 'components.pc.LightsOut.on' : 'components.pc.LightsOut.off'),
  })
}
</script>

<template>
  <div class="tiny-scrollbar h-full min-h-0 flex flex-col items-center gap-2 overflow-auto bg-gray-100 p-2 dark:bg-gray-800">
    <PcGameLevelPicker game="lights" :model-value="level" :labels="levelLabels" class="max-w-md shrink-0" @update:model-value="start" />

    <div class="max-w-[19rem] w-full flex items-center justify-between text-sm">
      <span class="font-bold tabular-nums">{{ t('components.pc.LightsOut.moves', { n: moves }) }}</span>
      <span class="text-gray-600 dark:text-gray-300">{{ t('components.pc.LightsOut.lit', { n: lit }, lit) }}</span>
    </div>

    <div
      class="grid aspect-square max-w-[19rem] w-full shrink-0 gap-1.5 rounded-lg bg-gray-900 p-2"
      :style="{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${size}, minmax(0, 1fr))` }"
      role="group"
      :aria-label="t('components.pc.LightsOut.board')"
    >
      <button
        v-for="(on, i) in lights"
        :key="i"
        type="button"
        class="min-h-0 min-w-0 rounded-md transition-colors duration-150 focus-visible:outline-3 focus-visible:outline-white"
        :class="on ? 'bg-amber-300 shadow-[0_0_10px_rgb(252_211_77/0.8)]' : 'bg-gray-700 hover:bg-gray-600'"
        :aria-label="label(i)"
        :aria-pressed="on"
        :disabled="won"
        @click="toggle(i)"
      />
    </div>

    <div class="max-w-[19rem] w-full flex justify-between gap-2">
      <UiButton variant="outline" tone="neutral" size="sm" native-type="button" :disabled="!moves || won" @click="restart">
        {{ t('components.pc.LightsOut.restart') }}
      </UiButton>
      <UiButton variant="outline" tone="brand" size="sm" native-type="button" @click="start()">
        {{ t('components.pc.LightsOut.next') }}
      </UiButton>
    </div>

    <div class="min-h-6 text-center text-sm" role="status">
      <template v-if="boxes">
        <p class="m-0 font-semibold">
          {{ t('components.pc.LightsOut.won', { n: moves }) }}
        </p>
        <PcGameReward game="lights" :boxes="boxes" />
      </template>
      <p v-else-if="!moves" class="m-0 text-gray-600 dark:text-gray-300">
        {{ t('components.pc.LightsOut.hint') }}
      </p>
    </div>
  </div>
</template>
