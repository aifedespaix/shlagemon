import type { ItemId } from '~/data/items'
import type { Item } from '~/type/item'
import { defineStore } from 'pinia'
import { allItems } from '~/data/items'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'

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
 * Stock vide : Auto s'éteint pour la stat et un toast prévient.
 */
export const useAutoPotionStore = defineStore('autoPotion', () => {
  const tiers = ref<AutoPotionTiers>(emptyTiers())
  /** Le joueur a déjà ouvert la feuille « Potions actives ». */
  const seen = ref(false)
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

  /** Boit une potion du palier voulu. Éteint Auto si le stock est vide. */
  function consume(stat: AutoPotionStat, percent: number, batch?: ConsumeBatch): boolean {
    const item = itemFor(stat, percent)
    if (!item)
      return false
    if (stockOf(item) <= 0) {
      tiers.value[stat] = null
      if (batch) {
        batch.empty.push({ stat, percent })
      }
      else {
        notifyEmpty([
          { stat, percent },
        ])
      }
      return false
    }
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
      }))
      return
    }
    toast.info(i18n.global.t('stores.autoPotion.renewedMany', {
      n: list.length,
      list: list.map(r => `${statLabel(r.stat)} +${r.percent} %`).join(', '),
    }, list.length))
  }

  function notifyEmpty(list: Empty[]) {
    if (list.length === 0)
      return
    if (list.length === 1) {
      toast.warning(i18n.global.t('stores.autoPotion.empty', {
        stat: statLabel(list[0].stat),
        percent: list[0].percent,
      }))
      return
    }
    toast.warning(i18n.global.t('stores.autoPotion.emptyMany', {
      list: list.map(r => statLabel(r.stat)).join(', '),
    }))
  }

  /**
   * Choisit le palier reconduit pour une stat (`null` = Off).
   * Si la stat n'a aucun effet en cours, une potion est bue tout de suite.
   */
  function setTier(stat: AutoPotionStat, percent: number | null) {
    if (percent === null) {
      tiers.value[stat] = null
      return
    }
    if (!itemFor(stat, percent))
      return
    tiers.value[stat] = percent
    if (!effectOf(stat))
      consume(stat, percent)
  }

  /** À appeler régulièrement : reconduit les effets terminés, suit un palier changé à la main. */
  function tick() {
    const batch: ConsumeBatch = { renewed: [], empty: [] }
    for (const stat of AUTO_POTION_STATS) {
      const tier = tiers.value[stat]
      if (tier === null)
        continue
      const effect = effectOf(stat)
      if (effect) {
        if (effect.percent !== tier && itemFor(stat, effect.percent))
          tiers.value[stat] = effect.percent
        continue
      }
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
    seen.value = false
  }

  return {
    tiers,
    seen,
    markSeen,
    activeCount,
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
