import type { ItemId } from '~/data/items'
import type { Item, ItemCategory } from '~/type/item'
import type { DexShlagemon } from '~/type/shlagemon'
import { defineStore } from 'pinia'
import {
  allItems,
  badgeBox as badgeBoxItem,
  chromaticPotion,
  eggBox as eggBoxItem,
  odorElixir,
  shlagPotion,
  shlagPurePotion,
  slipItems,
} from '~/data/items'
import { bouillie, cocktails } from '~/data/items/cocktails'
import { fachRepel } from '~/data/items/fachRepel'
import { hyperShlageball, masterShlageball, shlageball, superShlageball } from '~/data/items/shlageball'
import { allShlagemons } from '~/data/shlagemons'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { rollBouillie } from '~/utils/bouillie'
import { openAction } from '~/utils/notificationActions'
import { useAudioStore } from './audio'
import { useChromaticPotionStore } from './chromaticPotion'
import { useOdorElixirStore } from './odorElixir'

export const useInventoryStore = defineStore('inventory', () => {
  const items = ref<Partial<Record<ItemId, number>>>({})
  const game = useGameStore()
  const dex = useShlagedexStore()
  const featureLock = useFeatureLockStore()
  const player = usePlayerStore()
  const captureLimitModal = useCaptureLimitModalStore()
  const itemUsage = useItemUsageStore()
  const eggBox = useEggBoxStore()
  const badgeBox = useBadgeBoxStore()
  const chromaticPotionStore = useChromaticPotionStore()
  const odorElixirStore = useOdorElixirStore()
  const slipItemStore = useSlipItemStore()
  const audio = useAudioStore()
  const battleCooldown = useBattleItemCooldownStore()

  const categoryTranslationKeys: Record<ItemCategory, string> = {
    actif: 'components.panel.Inventory.category.active',
    passif: 'components.panel.Inventory.category.passive',
    utilitaire: 'components.panel.Inventory.category.utility',
    activable: 'components.panel.Inventory.category.activable',
    battle: 'components.panel.Inventory.category.battle',
  }

  interface ListedItem {
    item: Item
    qty: number
  }

  const list = computed(() =>
    Object.entries(items.value).reduce<ListedItem[]>((acc, [id, qty]) => {
      const item = allItems.find(i => i.id === id as ItemId)
      if (item)
        acc.push({ item, qty: qty ?? 0 })
      return acc
    }, []),
  )

  interface AddOptions {
    toast?: boolean
  }

  function add(id: ItemId, qty = 1, options: AddOptions = {}) {
    if (eggBox.unlocked && id.startsWith('oeuf-')) {
      eggBox.addEgg(id as EggItemId, qty)
      return
    }
    items.value[id] = (items.value[id] || 0) + qty
    if (options.toast) {
      const item = allItems.find(i => i.id === id)
      if (item?.category) {
        const categoryKey = categoryTranslationKeys[item.category as ItemCategory]
        toast.success(i18n.global.t('stores.inventory.toast.item', {
          qty,
          item: i18n.global.t(item.name),
          category: i18n.global.t(categoryKey),
        }), {
          category: 'money',
          level: 1,
          action: openAction('inventory', item.category),
        })
      }
    }
  }

  function remove(id: ItemId, qty = 1) {
    if (eggBox.unlocked && id.startsWith('oeuf-')) {
      eggBox.removeEgg(id as EggItemId, qty)
      return
    }
    if (!items.value[id])
      return
    items.value[id] -= qty
    if (items.value[id] <= 0)
      delete items.value[id]
  }

  /** Dans le sac ou porté par un Shlagémon. */
  function owns(id: ItemId): boolean {
    return !!items.value[id] || dex.shlagemons.some(m => m.heldItemId === id)
  }

  function buy(id: ItemId, qty = 1) {
    const item = allItems.find(i => i.id === id)
    if (!item)
      return false
    if (item.unique && owns(id))
      return false
    const cost = (item.price ?? 0) * qty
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
    add(id, qty)
    useQuestsStore().note('buy')
    return true
  }

  function sell(id: ItemId) {
    const item = allItems.find(i => i.id === id)
    if (!item || !items.value[id])
      return
    remove(id)
    game.addShlagidolar(Math.floor((item.price ?? 0) / 2), { source: 'sales' })
  }

  /** `target` : Shlagémon soigné, le principal par défaut (la fiche en désigne un autre). */
  function useItem(id: ItemId, target?: DexShlagemon) {
    if (featureLock.isInventoryLocked || !items.value[id])
      return false

    notifyAchievement({ type: 'item-used' })

    const item = allItems.find(i => i.id === id)
    if (!item)
      return false
    const panel = useMainPanelStore()
    if (panel.current === 'trainerBattle') {
      if (item.category !== 'battle' || battleCooldown.isActive)
        return false
    }
    /** Boss final : potions de soin comptées entre deux points de sauvegarde. */
    const finalBoss = useFinalBossStore()
    const bossHeal = finalBoss.isFighting && item.type === 'heal'
    if (bossHeal && finalBoss.healsLeft <= 0) {
      toast.info(i18n.global.t('components.panel.LaboratoryBoss.noHealLeft'), { category: 'combat', level: 1 })
      return false
    }
    const { icon, iconClass } = item

    const capture = () => {
      const level = 1
      if (level > player.captureLevelCap) {
        captureLimitModal.open(level)
        return false
      }
      const base = allShlagemons[Math.floor(Math.random() * allShlagemons.length)]
      const mon = dex.captureShlagemon(base, false, undefined, { source: 'item' })
      notifyAchievement({ type: 'capture', shiny: mon.isShiny })
      remove(id)
      return true
    }

    const handlers: Record<ItemId, () => boolean> = {
      [badgeBoxItem.id]: () => {
        badgeBox.open()
        return true
      },
      [eggBoxItem.id]: () => {
        eggBox.open()
        return true
      },
      [shlageball.id]: capture,
      [superShlageball.id]: capture,
      [hyperShlageball.id]: capture,
      [masterShlageball.id]: capture,
      [fachRepel.id]: () => {
        // Le magasin est chargé à la demande : il lit l'inventaire à sa création.
        useAmbushStore().activate()
        remove(id)
        toast.success(i18n.global.t('stores.ambush.used'), { category: 'combat', level: 0 })
        return true
      },
      [chromaticPotion.id]: () => {
        chromaticPotionStore.open(item)
        return true
      },
      [odorElixir.id]: () => {
        odorElixirStore.open(item)
        return true
      },
      ...Object.fromEntries(slipItems.map(slip => [
        slip.id,
        () => {
          slipItemStore.open(item)
          return true
        },
      ])),
      [shlagPotion.id]: () => {
        dex.healActivePercent(shlagPotion.power, target)
        remove(id)
        return true
      },
      [shlagPurePotion.id]: () => {
        dex.healActivePercent(shlagPurePotion.power, target)
        remove(id)
        return true
      },
    }

    /** En arène, une potion de stat n'a aucun effet : on la garde dans le sac. */
    const pausedPotion = () => {
      toast.info(i18n.global.t('stores.inventory.potionPausedArena'), { category: 'combat', level: 1 })
      return false
    }

    const boosters = {
      attack: dex.boostAttack,
      defense: dex.boostDefense,
      vitality: dex.boostVitality,
      xp: dex.boostXp,
      capture: dex.boostCapture,
    }

    /** Cocktail : deux effets d'un coup. */
    for (const drink of cocktails) {
      handlers[drink.id] = () => {
        if (dex.effectsSuspended)
          return pausedPotion()
        for (const { stat, percent } of drink.boosts)
          boosters[stat](percent, icon, iconClass)
        remove(id)
        usePotionInfoStore().trigger()
        return true
      }
    }

    handlers[bouillie.id] = () => {
      if (dex.effectsSuspended)
        return pausedPotion()
      const effect = rollBouillie()
      if (effect.kind === 'boost')
        boosters[effect.stat](effect.percent, icon, iconClass)
      else if (effect.kind === 'heal')
        dex.healActivePercent(effect.percent, target)
      remove(id)
      const key = effect.kind === 'nothing'
        ? `nothing${effect.gag}`
        : effect.kind
      toast.info(i18n.global.t(`stores.inventory.bouillie.${key}`, {
        percent: 'percent' in effect
          ? effect.percent
          : 0,
        stat: effect.kind === 'boost'
          ? i18n.global.t(`stores.autoPotion.stat.${effect.stat}`)
          : '',
      }), { category: 'combat', level: 1 })
      return true
    }

    const typeHandlers: Record<string, (power: number) => boolean> = {
      heal: (p: number) => {
        dex.healActive(p, target)
        remove(id)
        return true
      },
      defense: (p: number) => {
        if (dex.effectsSuspended)
          return pausedPotion()
        dex.boostDefense(p, icon, iconClass)
        remove(id)
        return true
      },
      attack: (p: number) => {
        if (dex.effectsSuspended)
          return pausedPotion()
        dex.boostAttack(p, icon, iconClass)
        remove(id)
        return true
      },
      vitality: (p: number) => {
        if (dex.effectsSuspended)
          return pausedPotion()
        dex.boostVitality(p, icon, iconClass)
        remove(id)
        return true
      },
      capture: (p: number) => {
        if (dex.effectsSuspended)
          return pausedPotion()
        dex.boostCapture(p, icon, iconClass)
        remove(id)
        return true
      },
      xp: (p: number) => {
        if (dex.effectsSuspended)
          return pausedPotion()
        dex.boostXp(p, icon, iconClass)
        remove(id)
        return true
      },
    }

    const handler = handlers[id]
      || (item.type && typeHandlers[item.type]
        ? () => typeHandlers[item.type!](item.power || 0)
        : undefined)
    const result = handler
      ? handler()
      : false
    if (result) {
      if (bossHeal)
        finalBoss.useHeal()
      itemUsage.markUsed(id)
      if (item.sfxId)
        audio.playSfx(item.sfxId)
      if ([
        'defense',
        'attack',
        'vitality',
        'xp',
        'capture',
      ].includes(item.type ?? '')) {
        usePotionInfoStore().trigger()
      }
      if (item.category === 'battle')
        battleCooldown.start(item.battleCooldown)
    }
    return result
  }

  function reset() {
    items.value = {}
  }

  return {
    items,
    list,
    add,
    remove,
    buy,
    owns,
    sell,
    useItem,
    reset,
  }
}, {
  persist: true,
})
