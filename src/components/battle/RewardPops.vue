<script setup lang="ts">
import type { BattleRewardEvent } from '~/stores/battleFeedback'

/**
 * Rewards of a won fight ("+3 Shlagédollars", "+86 XP") rising from the
 * defeated enemy, so every victory reads as a gain at a glance.
 */
const feedback = useBattleFeedbackStore()
const { t } = useI18n()
const { fmt } = useNumberFormat()
const { entries, push } = useTimedEntries<Omit<BattleRewardEvent, 'id'>>(1300, 3)

const dex = useShlagedexStore()
const { entries: levelEntries, push: pushLevel } = useTimedEntries<{ lvl: number }>(1300, 1)

// « NIV. n ! » quand le Shlagémon actif gagne un niveau.
watch(() => dex.activeShlagemon?.lvl, (lvl, old) => {
  if (lvl && old && lvl > old)
    pushLevel({ lvl })
})

watch(() => feedback.lastReward, (reward) => {
  if (reward)
    push({ coins: reward.coins, xp: reward.xp, shlagpur: reward.shlagpur })
})
</script>

<template>
  <div class="pointer-events-none absolute inset-x-0 top-[35%] z-110 flex justify-center" aria-hidden="true">
    <div
      v-for="reward in entries"
      :key="reward.id"
      class="reward-pop absolute flex flex-col items-center gap-0.5 text-base font-black"
    >
      <span v-if="reward.coins > 0" class="reward-line flex items-center gap-1 text-amber-400">
        +<UiNum :value="reward.coins" />
        <IconShlagidolar class="h-5 w-5" />
      </span>
      <span v-if="reward.shlagpur > 0" class="reward-line flex items-center gap-1 text-fuchsia-300">
        +<UiNum :value="reward.shlagpur" />
        <IconShlagpur class="h-5 w-5" />
      </span>
      <span v-if="reward.xp > 0" class="reward-line text-sm text-brand-ink">
        {{ t('components.battle.RewardPops.xp', { n: fmt(reward.xp) }) }}
      </span>
    </div>
    <div
      v-for="lv in levelEntries"
      :key="`lvl-${lv.id}`"
      class="reward-pop absolute text-lg text-violet-300 font-black -top-6"
    >
      <span class="reward-line">{{ t('components.battle.RewardPops.levelUp', { n: lv.lvl }) }}</span>
    </div>
  </div>
</template>

<style scoped>
.reward-line {
  -webkit-text-stroke: 1px rgba(0, 0, 0, 0.45);
  text-shadow: 0 2px 0 rgba(0, 0, 0, 0.3);
}
.reward-pop {
  animation: reward-rise 1.25s cubic-bezier(0.2, 0.9, 0.3, 1) forwards;
}
@keyframes reward-rise {
  0% {
    opacity: 0;
    transform: translateY(10px) scale(0.5);
  }
  15% {
    opacity: 1;
    transform: translateY(0) scale(1.2);
  }
  30% {
    transform: translateY(-6px) scale(1);
  }
  75% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: translateY(-48px) scale(1);
  }
}
@media (prefers-reduced-motion: reduce) {
  :global(html:not(.reduce-motion-off) .reward-pop) {
    animation: none;
  }
}
:global(html.reduce-motion .reward-pop) {
  animation: none;
}
</style>
