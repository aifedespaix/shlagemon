<script setup lang="ts">
import type { PcGameId, PcGameLevel } from '~/data/pc/games'
import { boxesFor, PC_GAME_LEVELS, pcGames } from '~/data/pc/games'

/**
 * The three levels of a PC game, playable in any order. Each shows what it
 * pays in loot boxes, and whether today's reward is already taken.
 */
const props = defineProps<{
  game: PcGameId
  modelValue: PcGameLevel
  /** Name of each level, shown under its number. */
  labels: Record<PcGameLevel, string>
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
        class="min-h-14 flex flex-col items-center justify-center gap-0.5 border-2 rounded-lg px-1.5 py-1 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-blue-500"
        :class="modelValue === level
          ? 'border-blue-600 bg-blue-600 text-white'
          : 'border-transparent bg-white text-gray-700 hover:bg-gray-100 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600'"
        @click="sfx.play('pcClick'); emit('update:modelValue', level)"
      >
        <span class="font-bold">{{ t('components.pc.game.LevelPicker.number', { n: level }) }} · {{ labels[level] }}</span>
        <span class="flex items-center gap-1" :class="available[i] ? '' : 'opacity-60'">
          <span class="inline-block size-5">
            <LootboxBox :tier="tier" />
          </span>
          <span class="font-semibold tabular-nums">×{{ boxesFor(game, level) }}</span>
          <span v-if="!available[i]" class="i-carbon:checkmark h-3.5 w-3.5" aria-hidden="true" />
          <span class="sr-only">{{ available[i] ? t('components.pc.game.LevelPicker.available', { n: boxesFor(game, level) }) : t('components.pc.game.LevelPicker.taken') }}</span>
        </span>
      </button>
    </div>
    <p class="m-0 text-center text-[11px] text-gray-600 dark:text-gray-300">
      {{ t('components.pc.game.LevelPicker.rule') }}
    </p>
  </div>
</template>
