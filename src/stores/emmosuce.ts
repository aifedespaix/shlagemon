import type { ItemId } from '~/data/items'
import type { ShelfSlot } from '~/utils/emmosuce'
import { defineStore } from 'pinia'
import { allItems } from '~/data/items'
import { buildShelf, donationPoints, hourKey, isTradable, levelFor } from '~/utils/emmosuce'

/**
 * Émmosüce, la ressourcerie de l'abbé Bière : on donne l'inutile, la cagnotte monte,
 * l'étal de l'heure devient plus généreux. Les dons sont définitifs.
 */
export const useEmmosuceStore = defineStore('emmosuce', () => {
  const inventory = useInventoryStore()
  const game = useGameStore()

  /** Points de don cumulés (jamais dépensés). */
  const points = ref(0)
  const donatedItems = ref(0)
  const introSeen = ref(false)
  /** Heure de l'étal pour laquelle `bought` est valable. */
  const boughtHour = ref(0)
  /** Quantité déjà achetée par rayon, pour l'heure courante. */
  const bought = ref<Record<number, number>>({})

  const level = computed(() => levelFor(points.value))

  function shelf(now = Date.now()): ShelfSlot[] {
    return buildShelf(hourKey(now), level.value, allItems.filter(isTradable))
  }

  function syncHour(now = Date.now()) {
    const h = hourKey(now)
    if (boughtHour.value !== h) {
      boughtHour.value = h
      bought.value = {}
    }
  }

  function remaining(slot: ShelfSlot, now = Date.now()): number {
    syncHour(now)
    return Math.max(0, slot.qty - (bought.value[slot.index] ?? 0))
  }

  /** Donne des objets : renvoie les points gagnés. */
  function donate(entries: readonly { id: string, qty: number }[]): number {
    let gained = 0
    for (const { id, qty } of entries) {
      const item = allItems.find(i => i.id === id)
      const have = inventory.items[id as ItemId] ?? 0
      const n = Math.min(Math.floor(qty), have)
      if (!item || !isTradable(item) || n <= 0)
        continue
      inventory.remove(id as ItemId, n)
      gained += donationPoints(item) * n
      donatedItems.value += n
    }
    points.value += gained
    return gained
  }

  /** Achète `qty` exemplaires d'un rayon ouvert, payés dans la monnaie de l'objet. */
  function buy(slot: ShelfSlot, qty: number, now = Date.now()): boolean {
    qty = Math.floor(qty)
    const item = allItems.find(i => i.id === slot.itemId)
    if (!item || slot.lockedUntil !== null || qty < 1 || qty > remaining(slot, now))
      return false
    const cost = slot.price * qty
    if (item.currency === 'shlagidiamond') {
      if (game.shlagidiamond < cost)
        return false
      game.addShlagidiamond(-cost)
    }
    else if (item.currency === 'shlagpur') {
      if (game.shlagpur < cost)
        return false
      game.addShlagpur(-cost)
    }
    else {
      if (game.shlagidolar < cost)
        return false
      game.addShlagidolar(-cost)
    }
    bought.value[slot.index] = (bought.value[slot.index] ?? 0) + qty
    inventory.add(slot.itemId as ItemId, qty)
    return true
  }

  function markIntroSeen() {
    introSeen.value = true
  }

  function reset() {
    points.value = 0
    donatedItems.value = 0
    introSeen.value = false
    boughtHour.value = 0
    bought.value = {}
  }

  return {
    points,
    donatedItems,
    introSeen,
    level,
    boughtHour,
    bought,
    shelf,
    remaining,
    donate,
    buy,
    markIntroSeen,
    reset,
  }
}, {
  persist: {
    pick: [
      'points',
      'donatedItems',
      'introSeen',
      'boughtHour',
      'bought',
    ],
  },
})
