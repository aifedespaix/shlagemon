import type { ItemId } from '~/data/items'
import type { Item } from '~/type/item'
import type { DonationQuote, DonationState, ShelfSlot, WantedSlot } from '~/utils/emmosuce'
import { defineStore } from 'pinia'
import { emmosuceSpecials, specialDef } from '~/data/emmosuceSpecials'
import { allItems } from '~/data/items'
import { villageZones } from '~/data/zones/villages'
import { buildShelf, buildWanted, BUY_HOURLY_CAP, buyPoints, dayOf, donationPoints, hourKey, isTradable, levelFor, pointsForPrice, quoteDonation, rollEggPack, specialOpen, specialPrice, tierCatalog, wantedWindowOf } from '~/utils/emmosuce'
import { dollarsPerWin } from '~/utils/lootEconomy'
import { floorIndexes } from '~/utils/lootFloor'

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

  /** Objets possédés et objets vendus dans les villages accessibles : de quoi caler les paliers. */
  function knownItemIds(): string[] {
    const ids = new Set<string>(inventory.list.map(e => e.item.id))
    const { canAccess } = useZoneAccess(toRef(useShlagedexStore(), 'highestLevel'))
    for (const village of villageZones) {
      if (village.type !== 'village' || !canAccess(village))
        continue
      for (const poi of Object.values(village.pois)) {
        if (poi.type === 'shop')
          poi.items?.forEach(i => ids.add(i.id))
      }
    }
    return [...ids]
  }

  /** Étal de l'heure : potions et balls au palier que le joueur a débloqué, pas en dessous ni au-dessus. */
  function shelf(now = Date.now()): ShelfSlot[] {
    const catalog = tierCatalog(allItems.filter(isTradable), floorIndexes(knownItemIds()))
    return buildShelf(hourKey(now), level.value, catalog)
  }

  /* ───────────── Points à l'achat ───────────── */

  const buyThirds = ref(0)
  const buyHour = ref(0)
  const buyHourPoints = ref(0)
  /** Points d'achat à déduire du prochain don, par objet. */
  const credit = ref<Record<string, number>>({})

  function earned(weight: number, now: number) {
    const used = buyHour.value === hourKey(now)
      ? buyHourPoints.value
      : 0
    return buyPoints(weight, buyThirds.value, BUY_HOURLY_CAP - used)
  }

  function grant(weight: number, itemId: string | null, now: number) {
    const { points: won, thirds } = earned(weight, now)
    const hour = hourKey(now)
    buyHourPoints.value = (buyHour.value === hour
      ? buyHourPoints.value
      : 0) + won
    buyHour.value = hour
    buyThirds.value = thirds
    points.value += won
    if (itemId && won > 0)
      credit.value[itemId] = (credit.value[itemId] ?? 0) + won
  }

  /** Points que rapporterait l'achat de `qty` exemplaires d'un rayon. */
  function shelfPoints(slot: ShelfSlot, qty: number, now = Date.now()): number {
    const item = allItems.find(i => i.id === slot.itemId)
    return item
      ? earned(donationPoints(item) * qty, now).points
      : 0
  }

  /** Points que rapporterait un arrivage à ce prix. */
  function specialPoints(price: number, now = Date.now()): number {
    return earned(pointsForPrice(price), now).points
  }

  /* ───────────── Nouveautés ───────────── */

  const seenShelfHour = ref(0)
  const seenSpecialDay = ref(0)
  /** Objets et arrivages déjà regardés (ids d'objets, arrivages préfixés par `@`). */
  const seenIds = ref<string[]>([])

  /** Marque vus, et retourne ce qui ne l'avait jamais été. */
  function markSeen(kind: 'shelf' | 'specials', ids: readonly string[], now = Date.now()): string[] {
    const keys = ids.map(id => kind === 'specials'
      ? `@${id}`
      : id)
    const known = new Set(seenIds.value)
    const news = ids.filter((_, i) => !known.has(keys[i]))
    if (news.length) {
      seenIds.value = [
        ...new Set([
          ...seenIds.value,
          ...keys,
        ]),
      ]
    }
    if (kind === 'shelf')
      seenShelfHour.value = hourKey(now)
    else
      seenSpecialDay.value = dayOf(hourKey(now))
    return news
  }

  /* ───────────── Arrivages ───────────── */

  /** Jour de `specialBought` et exemplaires déjà achetés par arrivage ce jour-là. */
  const specialDay = ref(0)
  const specialBought = ref<Record<string, number>>({})

  /** Exemplaires déjà achetés aujourd'hui (sans rien modifier : sûr dans un `computed`). */
  function boughtToday(id: string, now = Date.now()): number {
    return specialDay.value === dayOf(hourKey(now))
      ? specialBought.value[id] ?? 0
      : 0
  }

  /** Valeur d'une victoire dans la plus haute zone sauvage accessible. */
  function winValue(): number {
    const { accessibleXpZones } = useZoneAccess(toRef(useShlagedexStore(), 'highestLevel'))
    return dollarsPerWin(Math.max(1, ...accessibleXpZones.value.map(z => z.maxLevel)))
  }

  interface SpecialOffer {
    id: string
    level: number
    open: boolean
    price: number
    left: number
  }

  /** Arrivages avec prix du moment, ouverture et exemplaires restants aujourd'hui. */
  function specials(now = Date.now()): SpecialOffer[] {
    const etron = useEtronStore()
    const win = winValue()
    return emmosuceSpecials.map(def => ({
      id: def.id,
      level: def.level,
      open: specialOpen(def, level.value),
      price: specialPrice(def, win, etron.price),
      left: Math.max(0, def.daily - boughtToday(def.id, now)),
    }))
  }

  /** Achète un exemplaire d'un arrivage ouvert, payé en Shlagidollars. */
  function buySpecial(id: string, now = Date.now(), rng: () => number = Math.random): boolean {
    const def = specialDef(id)
    useEtronStore().sync(now)
    const offer = specials(now).find(o => o.id === id)
    if (!def || !offer || !offer.open || offer.left < 1 || game.shlagidolar < offer.price)
      return false
    game.addShlagidolar(-offer.price, { source: 'shop' })
    grant(pointsForPrice(offer.price), def.reward.kind === 'item'
      ? def.reward.id
      : null, now)
    const day = dayOf(hourKey(now))
    if (specialDay.value !== day) {
      specialDay.value = day
      specialBought.value = {}
    }
    specialBought.value[id] = (specialBought.value[id] ?? 0) + 1
    const r = def.reward
    if (r.kind === 'shlagpur')
      game.addShlagpur(r.amount)
    else if (r.kind === 'shares')
      useEtronStore().grantShares(r.count, offer.price)
    else if (r.kind === 'item')
      inventory.add(r.id, r.qty)
    else
      Object.entries(rollEggPack(r.count, r.psy, rng)).forEach(([egg, qty]) => inventory.add(egg as ItemId, qty))
    return true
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
      credit: credit.value,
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
      // Le crédit d'achat est soldé par ce don (voir `quoteDonation`).
      const owed = (credit.value[id] ?? 0) - donationPoints(item) * n
      if (owed > 0)
        credit.value[id] = owed
      else
        delete credit.value[id]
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
    // Demande honorée : les potions gardées pour elle redeviennent buvables.
    if (q.claimed.length) {
      const auto = useAutoPotionStore()
      wanted(now).filter(w => q.claimed.includes(w.index)).forEach(w => auto.release(w.itemId))
    }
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
      game.addShlagidolar(-cost, { source: 'shop' })
    }
    bought.value[slot.index] = (bought.value[slot.index] ?? 0) + qty
    grant(donationPoints(item) * qty, item.id, now)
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
    specialDay.value = 0
    specialBought.value = {}
    capHour.value = 0
    capPoints.value = 0
    countsDay.value = 0
    counts.value = {}
    wantedWindow.value = 0
    wantedClaimed.value = []
    buyThirds.value = 0
    buyHour.value = 0
    buyHourPoints.value = 0
    credit.value = {}
    seenShelfHour.value = 0
    seenSpecialDay.value = 0
    seenIds.value = []
  }

  return {
    buyThirds,
    buyHour,
    buyHourPoints,
    credit,
    shelfPoints,
    specialPoints,
    seenShelfHour,
    seenSpecialDay,
    seenIds,
    markSeen,
    points,
    donatedItems,
    introSeen,
    level,
    boughtHour,
    bought,
    shelf,
    specials,
    buySpecial,
    specialDay,
    specialBought,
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
      'specialDay',
      'specialBought',
      'capHour',
      'capPoints',
      'countsDay',
      'counts',
      'wantedWindow',
      'wantedClaimed',
      'buyThirds',
      'buyHour',
      'buyHourPoints',
      'credit',
      'seenShelfHour',
      'seenSpecialDay',
      'seenIds',
    ],
  },
})
