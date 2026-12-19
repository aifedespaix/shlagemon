<script setup lang="ts">
import type { PcGameId, PcGameLevel } from '~/data/pc/games'
import { boxesFor, PC_GAME_LEVELS, pcGames } from '~/data/pc/games'

/**
 * The three levels of a PC game, playable in any order. Each shows what it
 * pays in loot boxes, and whether today's reward is already taken. The level
 * `armed` is waiting for a second tap (a game in progress would be lost).
 */
const props = defineProps<{
  game: PcGameId
  modelValue: PcGameLevel
  armed?: PcGameLevel | null
}>()

const emit = defineEmits<{
  'update:modelValue': [level: PcGameLevel]
}>()

const { t } = useI18n()
const games = usePcGamesStore()
const sfx = usePcSfx()

const tier = computed(() => pcGames[props.game].tier)
const available = computed(() => PC_GAME_LEVELS.map(level => games.rewardAvailable(props.game, level)))
</script>

<template>
  <div class="w-full flex flex-col gap-1">
    <div class="grid grid-cols-3 gap-1.5" role="radiogroup" :aria-label="t('components.pc.game.LevelPicker.level')">
      <button
        v-for="(level, i) in PC_GAME_LEVELS"
        :key="level"
        type="button"
        role="radio"
        :aria-checked="modelValue === level"
        class="h-11 flex items-center justify-center gap-1.5 border-2 rounded-lg px-1 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-blue-500"
        :class="armed === level
          ? 'border-red-700 bg-red-700 text-white'
          : modelValue === level
            ? 'border-blue-700 bg-blue-700 text-white'
            : 'border-gray-300 bg-white text-gray-800 hover:bg-gray-100 dark:border-gray-600 dark:bg-gray-700 dark:text-gray-100 dark:hover:bg-gray-600'"
        @click="sfx.play('pcClick'); emit('update:modelValue', level)"
      >
        <template v-if="armed === level">
          <span class="i-carbon:warning-filled h-5 w-5" aria-hidden="true" />
          <span class="font-bold">{{ t('components.pc.game.LevelPicker.confirm') }}</span>
        </template>
        <template v-else>
          <span class="font-bold">{{ t('components.pc.game.LevelPicker.number', { n: level }) }}</span>
          <span class="flex items-center gap-0.5" :class="available[i] ? '' : 'opacity-70'">
            <span class="inline-block size-5">
              <LootboxBox :tier="tier" />
            </span>
            <span class="font-semibold tabular-nums">×{{ boxesFor(game, level) }}</span>
            <span v-if="!available[i]" class="i-carbon:checkmark h-4 w-4" aria-hidden="true" />
          </span>
        </template>
        <span class="sr-only">{{ available[i] ? t('components.pc.game.LevelPicker.available', { n: boxesFor(game, level) }) : t('components.pc.game.LevelPicker.taken') }}</span>
      </button>
    </div>
  </div>
</template>
