import { defineStore } from 'pinia'

/** Reward displayed above the defeated enemy at the end of a fight. */
export interface BattleRewardEvent {
  readonly id: number
  readonly coins: number
  readonly xp: number
}

/** Number of manual hits after which the "tap" hint is no longer shown. */
export const TAP_HINT_CLICKS = 10

/**
 * Visual feedback shared between the battle logic and the battle UI:
 * rewards earned on a win, and the onboarding "tap the enemy" hint.
 */
export const useBattleFeedbackStore = defineStore('battleFeedback', () => {
  /** Total manual hits ever performed (only used for onboarding hints). */
  const totalClicks = ref(0)
  /** Last reward earned, consumed by the battle UI. */
  const lastReward = ref<BattleRewardEvent | null>(null)
  let rewardId = 0

  const showTapHint = computed(() => totalClicks.value < TAP_HINT_CLICKS)

  function registerClick() {
    if (totalClicks.value < TAP_HINT_CLICKS)
      totalClicks.value += 1
  }

  function pushReward(coins: number, xp: number) {
    if (coins <= 0 && xp <= 0)
      return
    lastReward.value = { id: ++rewardId, coins, xp }
  }

  return {
    totalClicks,
    lastReward,
    showTapHint,
    registerClick,
    pushReward,
  }
}, {
  persist: {
    pick: ['totalClicks'],
  },
})
