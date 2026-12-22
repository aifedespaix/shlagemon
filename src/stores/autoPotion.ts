import type { ItemId } from '~/data/items'
import type { Item } from '~/type/item'
import { defineStore } from 'pinia'
import { allItems } from '~/data/items'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { hourKey, wantedWindowOf } from '~/utils/emmosuce'
import { openAction } from '~/utils/notificationActions'

/** Stats dont la potion dure 10 minutes. */
export const AUTO_POTION_STATS = [
  'attack',
  'defense',
  'xp',
  'vitality',
  'capture',
] as const
export type AutoPotionStat = typeof AUTO_POTION_STATS[number]
export type AutoPotionTiers = Record<AutoPotionStat, number | null>

export interface AutoPotionTier {
  /** Bonus en pourcentage (10, 25, 50). */
  percent: number
  item: Item
}

/** Potions d'une stat, du palier le plus faible au plus fort. */
export function potionTiersFor(stat: AutoPotionStat): AutoPotionTier[] {
  return (allItems as readonly Item[])
    .filter(i => i.type === stat && typeof i.power === 'number')
    .map(item => ({ percent: item.power as number, item }))
    .sort((a, b) => a.percent - b.percent)
}

/** Identifiants de toutes les potions de stats (tous paliers). */
export const STAT_POTION_IDS: string[] = AUTO_POTION_STATS.flatMap(s => potionTiersFor(s).map(t => t.item.id))

interface Renewed { stat: AutoPotionStat, percent: number, left: number }
interface Empty { stat: AutoPotionStat, percent: number }
interface ConsumeBatch { renewed: Renewed[], empty: Empty[] }

function emptyTiers(): AutoPotionTiers {
  return {
    attack: null,
    defense: null,
    xp: null,
    vitality: null,
    capture: null,
  }
}

/**
 * Renouvellement automatique des potions de stats.
 *
 * Pour chaque stat, on mémorise le palier à reconduire (ou rien). Quand l'effet
 * de la stat n'est plus actif, une potion de ce même palier est consommée.
 * Stock vide : le palier reste mémorisé (« en attente de stock »), une seule
 * alerte est affichée, et la reconduction reprend dès qu'une potion de ce
 * palier est de nouveau possédée. Aucun repli automatique vers un autre palier.
 */
export const useAutoPotionStore = defineStore('autoPotion', () => {
  const tiers = ref<AutoPotionTiers>(emptyTiers())
  /** Le joueur a déjà ouvert la feuille « Potions actives ». */
  const seen = ref(false)
  /** Stats déjà averties d'un stock vide (non persisté, évite le spam). */
  const warned = ref<Record<AutoPotionStat, boolean>>({
    attack: false,
    defense: false,
    xp: false,
    vitality: false,
    capture: false,
  })
  /**
   * Potions mises de côté pour l'abbé Bière (Émmosüce) : Auto ne descend pas
   * sous ce stock tant que la liste des objets recherchés n'a pas changé.
   */
  const held = ref<Record<string, { qty: number, window: number }>>({})
  const dex = useShlagedexStore()
  const inventory = useInventoryStore()

  const activeCount = computed(() => AUTO_POTION_STATS.filter(s => tiers.value[s] !== null).length)

  function effectOf(stat: AutoPotionStat) {
    const now = Date.now()
    return dex.effects.find(e => e.type === stat && e.expiresAt > now)
  }

  function itemFor(stat: AutoPotionStat, percent: number): Item | undefined {
    return potionTiersFor(stat).find(t => t.percent === percent)?.item
  }

  function stockOf(item: Item): number {
    return inventory.items[item.id as ItemId] ?? 0
  }

  function heldQty(itemId: string): number {
    const entry = held.value[itemId]
    return entry && entry.window === wantedWindowOf(hourKey(Date.now()))
      ? entry.qty
      : 0
  }

  function hold(itemId: string, qty: number) {
    held.value[itemId] = {
      qty,
      window: wantedWindowOf(hourKey(Date.now())),
    }
  }

  function release(itemId: string) {
    delete held.value[itemId]
  }

  /** Stock qu'Auto a le droit de boire (hors potions mises de côté). */
  function drinkable(item: Item): number {
    return Math.max(0, stockOf(item) - heldQty(item.id))
  }

  function boost(stat: AutoPotionStat, item: Item) {
    const args = [item.power ?? 0, item.icon, item.iconClass] as const
    if (stat === 'attack')
      dex.boostAttack(...args)
    else if (stat === 'defense')
      dex.boostDefense(...args)
    else if (stat === 'xp')
      dex.boostXp(...args)
    else if (stat === 'vitality')
      dex.boostVitality(...args)
    else
      dex.boostCapture(...args)
  }

  function statLabel(stat: AutoPotionStat) {
    return i18n.global.t(`stores.autoPotion.stat.${stat}`)
  }

  /** Palier choisi, sans potion en stock et pas déjà en cours : on attend du stock. */
  function isWaiting(stat: AutoPotionStat): boolean {
    const tier = tiers.value[stat]
    if (tier === null)
      return false
    const item = itemFor(stat, tier)
    if (!item || drinkable(item) > 0)
      return false
    return effectOf(stat)?.percent !== tier
  }

  const waitingCount = computed(() => AUTO_POTION_STATS.filter(isWaiting).length)

  /** Boit une potion du palier voulu. Stock vide : le palier est conservé, une seule alerte. */
  function consume(stat: AutoPotionStat, percent: number, batch?: ConsumeBatch): boolean {
    const item = itemFor(stat, percent)
    if (!item)
      return false
    // Le reste est gardé pour l'abbé à la demande du joueur : rien à signaler.
    if (stockOf(item) > 0 && drinkable(item) <= 0)
      return false
    if (stockOf(item) <= 0) {
      if (!warned.value[stat]) {
        warned.value[stat] = true
        if (batch) {
          batch.empty.push({ stat, percent })
        }
        else {
          notifyEmpty([
            { stat, percent },
          ])
        }
      }
      return false
    }
    warned.value[stat] = false
    inventory.remove(item.id as ItemId)
    boost(stat, item)
    const done = {
      stat,
      percent,
      left: stockOf(item),
    }
    if (batch)
      batch.renewed.push(done)
    else
      notifyRenewed([done])
    return true
  }

  /** Une seule notification, même si plusieurs potions sont reconduites d'un coup. */
  function notifyRenewed(list: Renewed[]) {
    if (list.length === 0)
      return
    if (list.length === 1) {
      const [r] = list
      toast.info(i18n.global.t('stores.autoPotion.renewed', {
        stat: statLabel(r.stat),
        percent: r.percent,
        left: r.left,
      }), {
        category: 'money',
        level: 0,
        action: openAction('boost'),
      })
      return
    }
    toast.info(i18n.global.t('stores.autoPotion.renewedMany', {
      n: list.length,
      list: list.map(r => `${statLabel(r.stat)} +${r.percent} %`).join(', '),
    }, list.length), {
      category: 'money',
      level: 0,
      action: openAction('boost'),
    })
  }

  function notifyEmpty(list: Empty[]) {
    if (list.length === 0)
      return
    // The potions of a stat share their tab: open it (several stats = the first one's tab).
    const tab = potionTiersFor(list[0].stat)[0]?.item.category
    if (list.length === 1) {
      toast.warning(i18n.global.t('stores.autoPotion.empty', {
        stat: statLabel(list[0].stat),
        percent: list[0].percent,
      }), {
        category: 'money',
        level: 2,
        action: openAction('inventory', tab),
      })
      return
    }
    toast.warning(i18n.global.t('stores.autoPotion.emptyMany', {
      list: list.map(r => statLabel(r.stat)).join(', '),
    }), {
      category: 'money',
      level: 2,
      action: openAction('inventory', tab),
    })
  }

  /**
   * Choisit le palier reconduit pour une stat (`null` = Off).
   * Si la stat n'a aucun effet en cours, une potion est bue tout de suite.
   */
  function setTier(stat: AutoPotionStat, percent: number | null) {
    applyTier(stat, percent)
  }

  function applyTier(stat: AutoPotionStat, percent: number | null, batch?: ConsumeBatch) {
    warned.value[stat] = false
    if (percent === null) {
      tiers.value[stat] = null
      return
    }
    if (!itemFor(stat, percent))
      return
    tiers.value[stat] = percent
    if (!effectOf(stat))
      consume(stat, percent, batch)
  }

  /** Règle toutes les stats sur le même palier (`null` = tout désactiver), avec une seule notification. */
  function setAllTiers(percent: number | null) {
    const batch: ConsumeBatch = { renewed: [], empty: [] }
    for (const stat of AUTO_POTION_STATS)
      applyTier(stat, percent, batch)
    notifyRenewed(batch.renewed)
    notifyEmpty(batch.empty)
  }

  /** Palier commun à toutes les stats (`null` si elles diffèrent ou si Auto est éteint). */
  const commonTier = computed<number | null>(() => {
    const first = tiers.value[AUTO_POTION_STATS[0]]
    return AUTO_POTION_STATS.every(s => tiers.value[s] === first)
      ? first
      : null
  })

  /** À appeler régulièrement : reconduit les effets terminés avec le palier choisi. */
  function tick() {
    // Potions en pause (arène) : aucune reconduction, le stock reste intact.
    if (dex.effectsSuspended)
      return
    const batch: ConsumeBatch = { renewed: [], empty: [] }
    for (const stat of AUTO_POTION_STATS) {
      const tier = tiers.value[stat]
      if (tier === null)
        continue
      // Un effet encore actif (même d'un autre palier) n'est jamais remplacé :
      // le palier choisi est bu à sa fin, sans repli vers un autre palier.
      if (effectOf(stat))
        continue
      consume(stat, tier, batch)
    }
    notifyRenewed(batch.renewed)
    notifyEmpty(batch.empty)
  }

  useIntervalFn(tick, 1000)

  function markSeen() {
    seen.value = true
  }

  function reset() {
    tiers.value = emptyTiers()
    held.value = {}
    seen.value = false
    warned.value = {
      attack: false,
      defense: false,
      xp: false,
      vitality: false,
      capture: false,
    }
  }

  return {
    tiers,
    held,
    heldQty,
    hold,
    release,
    seen,
    markSeen,
    activeCount,
    waitingCount,
    isWaiting,
    commonTier,
    setAllTiers,
    effectOf,
    itemFor,
    stockOf,
    setTier,
    tick,
    reset,
  }
}, {
  persist: true,
})
