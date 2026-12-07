import type { BallId } from '~/data/items/shlageball'
import { defineStore } from 'pinia'
import { balls, shlageball } from '~/data/items/shlageball'
import { useAutoEquip } from './helpers'
import { useInventoryStore } from './inventory'

export const useBallStore = defineStore('ball', () => {
  const inventory = useInventoryStore()
  const { current, owned, equip } = useAutoEquip(
    balls,
    id => inventory.items[id] || 0,
    (a, b) => b.catchBonus - a.catchBonus,
  )
  const isVisible = ref(false)
  /** Niveau de l'ennemi à capturer quand le choix est ouvert depuis un combat. */
  const targetLevel = ref<number | null>(null)

  const currentBall = computed(() =>
    current.value
      ? balls.find(b => b.id === current.value) || null
      : null,
  )

  /**
   * Ouvre le choix de balle.
   *
   * @param level - Niveau de l'ennemi visé : signale les balles trop faibles pour lui.
   */
  function open(level?: number) {
    targetLevel.value = level ?? null
    isVisible.value = true
  }

  function close() {
    isVisible.value = false
    targetLevel.value = null
  }

  function equipBall(id: BallId) {
    equip(id)
    close()
  }

  function reset() {
    current.value = shlageball.id
  }

  return {
    current,
    owned,
    currentBall,
    isVisible,
    targetLevel,
    open,
    close,
    equip: equipBall,
    reset,
  }
}, {
  // only keep the current ball across reloads
  persist: {
    pick: ['current'],
  },
})
