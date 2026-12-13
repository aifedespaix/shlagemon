import type { ItemId } from '~/data/items'
import type { Item } from '~/type/item'
import type { DonationQuote, DonationState, ShelfSlot, WantedSlot } from '~/utils/emmosuce'
import { defineStore } from 'pinia'
import { allItems } from '~/data/items'
import { villageZones } from '~/data/zones/villages'
import { buildShelf, buildWanted, dayOf, hourKey, isTradable, levelFor, quoteDonation, wantedWindowOf } from '~/utils/emmosuce'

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

  /** État du barème (plafond horaire, rendements du jour, recherchés honorés). */
  const capHour = ref(0)
  const capPoints = ref(0)
  const countsDay = ref(0)
  const counts = ref<Record<string, number>>({})
  const wantedWindow = ref(0)
  const wantedClaimed = ref<number[]>([])

  function state(): DonationState {
    return {
      hour: capHour.value,
      hourPoints: capPoints.value,
      day: countsDay.value,
      counts: counts.value,
      wantedWindow: wantedWindow.value,
      wantedClaimed: wantedClaimed.value,
    }
  }

  /** Objets plausibles : ceux du sac et ceux vendus dans les villages débloqués. */
  function wantedCandidates(): Item[] {
    const ids = new Set<string>(inventory.list.map(e => e.item.id))
    const dex = useShlagedexStore()
    const { canAccess } = useZoneAccess(toRef(dex, 'highestLevel'))
    for (const village of villageZones) {
      if (village.type !== 'village' || !canAccess(village))
        continue
      for (const poi of Object.values(village.pois)) {
        if (poi.type === 'shop')
          poi.items?.forEach(i => ids.add(i.id))
      }
    }
    return allItems.filter(i => ids.has(i.id))
  }

  /** Objets recherchés de la fenêtre courante, avec ceux déjà honorés. */
  function wanted(now = Date.now()): WantedSlot[] {
    const w = wantedWindowOf(hourKey(now))
    return buildWanted(w, wantedCandidates(), wantedWindow.value === w
      ? wantedClaimed.value
      : [])
  }

  /** Points qu'un don rapporterait (sans le faire). */
  function quote(entries: readonly { id: string, qty: number }[], now = Date.now()): DonationQuote {
    const list = entries.flatMap((e) => {
      const item = allItems.find(i => i.id === e.id)
      const n = Math.min(Math.floor(e.qty), inventory.items[e.id as ItemId] ?? 0)
      return item && isTradable(item) && n > 0
        ? [
            { item, qty: n },
          ]
        : []
    })
    return quoteDonation(list, state(), wanted(now), hourKey(now))
  }

  /** Donne : retire du sac, applique le barème. Retourne les points gagnés. */
  function donate(entries: readonly { id: string, qty: number }[], now = Date.now()): number {
    const hour = hourKey(now)
    const q = quote(entries, now)
    if (countsDay.value !== dayOf(hour)) {
      countsDay.value = dayOf(hour)
      counts.value = {}
    }
    const win = wantedWindowOf(hour)
    if (wantedWindow.value !== win) {
      wantedWindow.value = win
      wantedClaimed.value = []
    }
    for (const { id, qty } of entries) {
      const item = allItems.find(i => i.id === id)
      const have = inventory.items[id as ItemId] ?? 0
      const n = Math.min(Math.floor(qty), have)
      if (!item || !isTradable(item) || n <= 0)
        continue
      inventory.remove(id as ItemId, n)
      counts.value[id] = (counts.value[id] ?? 0) + n
      donatedItems.value += n
    }
    const base = q.points - q.bonus
    capPoints.value = (capHour.value === hour
      ? capPoints.value
      : 0) + base
    capHour.value = hour
    wantedClaimed.value = [
      ...wantedClaimed.value,
      ...q.claimed,
    ]
    points.value += q.points
    return q.points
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
    capHour.value = 0
    capPoints.value = 0
    countsDay.value = 0
    counts.value = {}
    wantedWindow.value = 0
    wantedClaimed.value = []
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
    quote,
    wanted,
    capHour,
    capPoints,
    countsDay,
    counts,
    wantedWindow,
    wantedClaimed,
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
      'capHour',
      'capPoints',
      'countsDay',
      'counts',
      'wantedWindow',
      'wantedClaimed',
    ],
  },
})
