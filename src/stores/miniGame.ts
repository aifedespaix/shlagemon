import type { MiniGameId } from '~/type/minigame'
import { defineStore } from 'pinia'
import { getMiniGame } from '~/data/minigames'
import { useQuestsStore } from '~/stores/quests'

export const useMiniGameStore = defineStore('miniGame', () => {
  const currentId = ref<MiniGameId | null>(null)
  const phase = ref<'intro' | 'game' | 'success' | 'failure' | 'draw'>('intro')
  const wins = ref(0)
  /** Victories by village, for the progress block of each village. */
  const winsByZone = ref<Record<string, number>>({})

  /** Début de la manche en cours, pour le temps passé par jeu. */
  let startedAt = 0

  function clock(result?: 'win' | 'lose' | 'draw') {
    if (startedAt && currentId.value)
      useStatsStore().recordGame(currentId.value, (Date.now() - startedAt) / 1000, result)
    startedAt = 0
  }

  function select(id: MiniGameId) {
    clock()
    currentId.value = id
    phase.value = 'intro'
  }

  function play() {
    startedAt = Date.now()
    phase.value = 'game'
  }

  function finish(result: 'win' | 'lose' | 'draw') {
    clock(result)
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
      useQuestsStore().trackDaily({ kind: 'villagegame' })
    }
    if (result === 'win')
      phase.value = 'success'
    else if (result === 'lose')
      phase.value = 'failure'
    else
      phase.value = 'draw'
  }

  function quit() {
    clock()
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
