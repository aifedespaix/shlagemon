<script setup lang="ts">
import type { AchievementCategory, AchievementDifficulty } from '~/utils/achievementMeta'
import { achievementCategoryStyle } from '~/utils/achievementStyle'

/** Médaille ronde : bague = palier de difficulté, glyphe = catégorie. */
const props = withDefaults(defineProps<{
  category: AchievementCategory
  difficulty: AchievementDifficulty
  locked?: boolean
  size?: number
}>(), { locked: false, size: 28 })

const style = computed(() => ({
  '--tc': `var(--ach-t${props.difficulty})`,
  '--cc': achievementCategoryStyle[props.category].color,
  'width': `${props.size}px`,
  'height': `${props.size}px`,
  'fontSize': `${Math.round(props.size * 0.5)}px`,
}))
</script>

<template>
  <div
    class="ach-medal"
    :class="{ 'is-locked': props.locked, 'is-platinum': props.difficulty === 4 && !props.locked }"
    :style="style"
    aria-hidden="true"
  >
    <div :class="achievementCategoryStyle[props.category].icon" />
  </div>
</template>
