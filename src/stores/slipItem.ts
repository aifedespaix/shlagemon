import type { Item } from '~/type/item'
import type { DexShlagemon } from '~/type/shlagemon'
import type { SlipEffectId } from '~/utils/slipEffects'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { openShlagemonAction } from '~/utils/notificationActions'
import { applySlipEffect, slipTargetReason } from '~/utils/slipEffects'
import { useInventoryStore } from './inventory'
import { useItemUsageStore } from './itemUsage'
import { useShlagedexStore } from './shlagedex'

/**
 * Les objets exclusifs de Slip Road : on choisit un Shlagémon, on relit
 * l'effet honnête, on confirme. L'effet appliqué n'est pas celui de l'annonce.
 */
export const useSlipItemStore = defineStore('slipItem', () => {
  const current = ref<Item | null>(null)
  const target = ref<DexShlagemon | null>(null)
  const isVisible = ref(false)
  const dex = useShlagedexStore()
  const inventory = useInventoryStore()
  const usage = useItemUsageStore()

  const ownedBases = computed(() => dex.shlagemons.map(m => m.base))

  function open(item: Item) {
    current.value = item
    target.value = null
    isVisible.value = true
  }

  function close() {
    isVisible.value = false
    current.value = null
    target.value = null
  }

  function reasonFor(mon: DexShlagemon): string | null {
    if (!current.value)
      return null
    return slipTargetReason(current.value.id as SlipEffectId, mon, ownedBases.value)
  }

  /** Utilisation directe depuis la fiche, qui a déjà fait relire l'effet. */
  function use(item: Item, mon: DexShlagemon) {
    current.value = item
    target.value = mon
    return confirm()
  }

  function confirm() {
    const item = current.value
    const mon = target.value
    if (!item || !mon || reasonFor(mon))
      return false
    const result = applySlipEffect(item.id as SlipEffectId, mon)
    useStatsStore().recordSlip('scams')
    inventory.remove(item.id)
    usage.markUsed(item.id)
    toast(i18n.global.t(`stores.slipItem.result.${result}`, {
      name: i18n.global.t(mon.base.name),
    }), {
      category: 'shlagemon',
      level: 1,
      action: openShlagemonAction(mon),
    })
    close()
    return true
  }

  return {
    current,
    target,
    isVisible,
    open,
    close,
    reasonFor,
    confirm,
    use,
  }
})
