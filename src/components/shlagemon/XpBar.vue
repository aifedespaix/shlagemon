<script setup lang="ts">
import type { DexShlagemon } from '~/type/shlagemon'
import { xpForLevel } from '~/utils/dexFactory'

const props = defineProps<{
  mon: DexShlagemon
  /** Version fine sans chiffres : étiquette « XP » + barre de 4px. */
  compact?: boolean
}>()

const maxXp = computed(() => xpForLevel(props.mon.lvl))
const isMaxLevel = computed(() => props.mon.lvl >= 100)

const { t } = useI18n()

// Éclat bref au gain de niveau (version compacte).
const levelFlash = ref(false)
let flashTimer: number | undefined
watch(() => props.mon.lvl, (lvl, old) => {
  if (!props.compact || lvl <= old)
    return
  levelFlash.value = false
  nextTick(() => {
    levelFlash.value = true
    window.clearTimeout(flashTimer)
    flashTimer = window.setTimeout(() => (levelFlash.value = false), 900)
  })
})
onBeforeUnmount(() => window.clearTimeout(flashTimer))
</script>

<template>
  <div
    v-if="props.compact"
    class="xp-compact flex items-center gap-1.5 rounded"
    :class="{ 'xp-level-flash': levelFlash }"
    :title="t('components.shlagemon.XpBar.experience')"
  >
    <span class="text-[9px] text-violet-500 font-bold leading-none tracking-wider dark:text-violet-300" aria-hidden="true">XP</span>
    <UiProgressBar
      :value="isMaxLevel ? 1 : props.mon.xp"
      :max="isMaxLevel ? 1 : maxXp"
      xp
      thin
      :rainbow="isMaxLevel"
      class="flex-1"
      :aria-label="t('components.shlagemon.XpBar.experience')"
    />
  </div>
  <div v-else class="flex flex-col">
    <div v-if="!isMaxLevel" class="mb-1 text-center text-xs">
      {{ t('components.shlagemon.XpBar.experience') }}: <UiAnimatedNumber :value="props.mon.xp" /> / <UiAnimatedNumber :value="maxXp" />
    </div>
    <UiProgressBar
      :value="isMaxLevel ? 1 : props.mon.xp"
      :max="isMaxLevel ? 1 : maxXp"
      xp
      :rainbow="isMaxLevel"
      class="w-full"
    />
  </div>
</template>

<style scoped>
.xp-level-flash {
  animation: xp-level-flash 0.9s ease-out;
}
@keyframes xp-level-flash {
  0% {
    box-shadow: 0 0 0 0 rgba(167, 139, 250, 0);
  }
  25% {
    box-shadow: 0 0 10px 3px rgba(167, 139, 250, 0.85);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(167, 139, 250, 0);
  }
}
@media (prefers-reduced-motion: reduce) {
  .xp-level-flash {
    animation: none;
  }
}
</style>
