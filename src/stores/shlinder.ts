import { defineStore } from 'pinia'
import { notifyAchievement } from '~/stores/achievements'

/** Which of the two replies the player picked. */
export type ShlinderReply = 'a' | 'b'

/** The player's swipes on Shlinder and what came out of them. */
export const useShlinderStore = defineStore('shlinder', () => {
  /** Matched profile ids mapped to the time of the match. */
  const matches = ref<Record<string, number>>({})
  /** Profile ids swiped left, suspended accounts included once seen. */
  const passed = ref<Record<string, boolean>>({})
  /** Reply sent to each match. */
  const replies = ref<Record<string, ShlinderReply>>({})

  function like(id: string, at = Date.now()) {
    matches.value[id] ??= at
    delete passed.value[id]
    notifyAchievement({ type: 'tally', key: 'shlinder' })
  }
  function pass(id: string) {
    passed.value[id] = true
    notifyAchievement({ type: 'tally', key: 'shlinder' })
  }
  function reply(id: string, choice: ShlinderReply) {
    if (matches.value[id])
      replies.value[id] ??= choice
  }
  /** Puts the rejected profiles back in the deck. */
  function replayPassed() {
    passed.value = {}
  }
  function reset() {
    matches.value = {}
    passed.value = {}
    replies.value = {}
  }

  return {
    matches,
    passed,
    replies,
    like,
    pass,
    reply,
    replayPassed,
    reset,
  }
}, {
  persist: true,
})
