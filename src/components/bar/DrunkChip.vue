<script setup lang="ts">
/**
 * Header chip shown while the player is drunk: level and time left. A tap
 * orders a coffee, which sobers the player up at once.
 */
const bar = useBarStore()
const { t } = useI18n()

const levelLabel = computed(() => t(`components.bar.DrunkChip.levels.${bar.drunkLevel}`))
const timeLeft = computed(() => {
  const seconds = bar.drunkSecondsLeft
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
})
const tooltip = computed(() => t('components.bar.DrunkChip.tooltip', { level: levelLabel.value, time: timeLeft.value }))
</script>

<template>
  <UiStatChip
    v-if="bar.drunkLevel > 0"
    action
    :tooltip="tooltip"
    :label="tooltip"
    @click="bar.soberUp()"
  >
    <span class="i-game-icons:beer-stein h-3.5 w-3.5 text-amber-600 sm:h-4 sm:w-4 dark:text-amber-400" aria-hidden="true" />
    <span class="hidden sm:inline">{{ levelLabel }}</span>
    <span>{{ timeLeft }}</span>
  </UiStatChip>
</template>
