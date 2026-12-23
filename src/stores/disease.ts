import { defineStore } from 'pinia'
import { toast } from '~/modules/toast'
import { openShlagemonAction } from '~/utils/notificationActions'

export const useDiseaseStore = defineStore('disease', () => {
  const active = ref(false)
  const remaining = ref(0)
  /** Combats à gagner au départ, pour montrer ce qu'il reste à passer. */
  const total = ref(0)
  const probability = 0.00001
  const events = useEventStore()

  function start() {
    active.value = true
    remaining.value = Math.round(Math.random() * 10)
    total.value = remaining.value
    const mon = useShlagedexStore().activeShlagemon
    toast(`Votre Shlagémon est malade ! Il reviendra à la normal après avoir gagné ${remaining.value} combats.`, {
      category: 'shlagemon',
      level: 1,
      action: mon
        ? openShlagemonAction(mon)
        : undefined,
    })
  }

  function clear() {
    active.value = false
    remaining.value = 0
    toast(`Votre Shlagémon n'est plus malade !`, { category: 'shlagemon', level: 1 })
  }

  function reset() {
    active.value = false
    remaining.value = 0
  }

  function onBattleEnd() {
    if (active.value) {
      remaining.value -= 1
      if (remaining.value <= 0)
        clear()
    }
    else if (Math.random() < probability) {
      start()
    }
  }

  // Ensure the listener is not registered multiple times
  events.off('battle:end', onBattleEnd)
  events.on('battle:end', onBattleEnd)

  // Remove the listener when the store is disposed
  onScopeDispose(() => {
    events.off('battle:end', onBattleEnd)
  })

  return {
    active,
    remaining,
    total,
    start,
    reset,
  }
}, {
  persist: {
    afterHydrate(ctx) {
      const store = ctx.store as ReturnType<typeof useDiseaseStore>
      if (!isRef(store.active))
        store.active = ref(Boolean(store.active))
      if (!isRef(store.remaining))
        store.remaining = ref(Number(store.remaining) || 0)
    },
  },
})
