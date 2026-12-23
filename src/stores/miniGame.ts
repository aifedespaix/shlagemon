import type { MiniGameId } from '~/type/minigame'
import { defineStore } from 'pinia'
import { getMiniGame } from '~/data/minigames'

export const useMiniGameStore = defineStore('miniGame', () => {
  const currentId = ref<MiniGameId | null>(null)
  const phase = ref<'intro' | 'game' | 'success' | 'failure' | 'draw'>('intro')
  const wins = ref(0)
  /** Victories by village, for the progress block of each village. */
  const winsByZone = ref<Record<string, number>>({})

  function select(id: MiniGameId) {
    currentId.value = id
    phase.value = 'intro'
  }

  function play() {
    phase.value = 'game'
  }

  function finish(result: 'win' | 'lose' | 'draw') {
    const def = currentId.value
      ? getMiniGame(currentId.value)
      : undefined
    if (result === 'win' && def) {
      const game = useGameStore()
      const inventory = useInventoryStore()
      if (def.reward.type === 'money')
        game.addShlagidolar(def.reward.amount, { source: 'games' })
      else if (def.reward.type === 'item')
        inventory.add(def.reward.itemId)
      wins.value += 1
      const zoneId = useZoneStore().currentId
      winsByZone.value[zoneId] = (winsByZone.value[zoneId] ?? 0) + 1
      notifyAchievement({ type: 'minigame-win' })
    }
    if (result === 'win')
      phase.value = 'success'
    else if (result === 'lose')
      phase.value = 'failure'
    else
      phase.value = 'draw'
  }

  function quit() {
    currentId.value = null
    phase.value = 'intro'
  }

  function reset() {
    currentId.value = null
    phase.value = 'intro'
    wins.value = 0
    winsByZone.value = {}
  }

  return {
    currentId,
    phase,
    wins,
    winsByZone,
    select,
    play,
    finish,
    quit,
    reset,
  }
}, {
  persist: {
    pick: ['wins', 'winsByZone'],
  },
})
