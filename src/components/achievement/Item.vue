<script setup lang="ts">
import { achievementMeta, achievementReward } from '~/utils/achievementMeta'
import { achievementBoxColor } from '~/utils/achievementStyle'

/** Une ligne du carnet : médaille, titre, progression et récompense. */
const props = withDefaults(defineProps<{
  achievement: Achievement & { achieved: boolean }
  opened?: boolean
}>(), { opened: false })
const emit = defineEmits<{ (e: 'toggle'): void, (e: 'claim'): void }>()

const store = useAchievementsStore()
const focus = useAchievementFocusStore()
const { t } = useI18n()
const { fmt } = useNumberFormat()
const { translate } = useTranslate()

const meta = computed(() => achievementMeta(props.achievement.id) ?? { category: 'misc' as const, difficulty: 1 as const })
const reward = computed(() => achievementReward(props.achievement.id))
const progress = computed(() => store.getProgress(props.achievement.id))
const claimed = computed(() => store.isClaimed(props.achievement.id))
const canClaim = computed(() => props.achievement.achieved && !!reward.value && !claimed.value)
const description = computed(() => translate(props.achievement.description, props.achievement.descriptionParams))
const showProgress = computed(() => !props.achievement.achieved && progress.value && progress.value.max > 1)
</script>

<template>
  <div
    class="ach-item min-w-0 flex cursor-pointer items-center gap-2 rounded-md px-1 py-1.5 hover:bg-black/5 dark:hover:bg-white/5"
    :class="{ 'is-focus': focus.highlightId === props.achievement.id }"
    :data-achievement-id="props.achievement.id"
    role="button"
    :aria-expanded="props.opened"
    :aria-label="translate(props.achievement.title, props.achievement.titleParams)"
    @click="emit('toggle')"
  >
    <AchievementMedal
      :category="meta.category"
      :difficulty="meta.difficulty"
      :locked="!props.achievement.achieved"
      :size="28"
    />
    <div class="min-w-0 flex-1">
      <div class="text-xs font-semibold leading-tight" :class="props.opened ? '' : 'truncate'">
        {{ translate(props.achievement.title, props.achievement.titleParams) }}
      </div>
      <div class="text-[11px] text-slate-500 leading-tight dark:text-slate-400" :class="props.opened ? '' : 'truncate'">
        <template v-if="showProgress && !props.opened">
          <UiNum :value="progress!.value" /> / <UiNum :value="progress!.max" />
        </template>
        <template v-else>
          {{ description }}
        </template>
      </div>
      <div v-if="props.opened && showProgress" class="mt-1">
        <UiProgressBar :value="progress!.value" :max="progress!.max" class="h-1" />
        <div class="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
          <UiNum :value="progress!.value" /> / <UiNum :value="progress!.max" />
        </div>
      </div>
    </div>
    <button
      v-if="canClaim && reward"
      type="button"
      class="flex flex-none items-center gap-1 rounded-md px-2 py-1 text-[11px] text-white font-bold dark:text-slate-900"
      :style="{ background: achievementBoxColor(reward.tier) }"
      @click.stop="emit('claim')"
    >
      <div class="i-carbon-gift" />
      {{ t('components.achievement.Item.claim', { n: fmt(reward.count) }) }}
    </button>
    <div
      v-else-if="reward && claimed"
      class="flex flex-none items-center gap-0.5 text-[11px] text-slate-500 dark:text-slate-400"
    >
      <div class="i-carbon-checkmark" />
      {{ t('components.achievement.Item.claimed') }}
    </div>
    <div
      v-else-if="reward"
      v-tooltip="t('components.achievement.Item.rewardTip', { n: fmt(reward.count), tier: t(`components.lootbox.tier.${reward.tier}`) })"
      class="flex flex-none items-center gap-0.5 border border-slate-300 rounded-md border-dashed px-1.5 py-0.5 text-[11px] text-slate-500 dark:border-slate-600 dark:text-slate-400"
    >
      <div class="i-carbon-gift" :style="{ color: achievementBoxColor(reward.tier) }" />
      ×<UiNum :value="reward.count" />
    </div>
  </div>
</template>

<style scoped>
.ach-item.is-focus {
  animation: ach-focus 2.2s ease-out;
}

@keyframes ach-focus {
  0%,
  60% {
    background: color-mix(in srgb, rgb(var(--brand-solid)) 28%, transparent);
    box-shadow: 0 0 0 2px color-mix(in srgb, rgb(var(--brand-solid)) 70%, transparent);
  }

  100% {
    background: transparent;
    box-shadow: 0 0 0 2px transparent;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ach-item.is-focus {
    animation: none;
    box-shadow: 0 0 0 2px rgb(var(--brand-solid));
  }
}
</style>
