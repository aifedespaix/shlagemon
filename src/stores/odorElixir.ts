import type { Item } from '~/type/item'
import type { DexShlagemon } from '~/type/shlagemon'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useInventoryStore } from './inventory'
import { useItemUsageStore } from './itemUsage'
import { useShlagedexStore } from './shlagedex'

export const useOdorElixirStore = defineStore('odorElixir', () => {
  const current = ref<Item | null>(null)
  const isVisible = ref(false)
  /** Dernier usage réussi : pilote le retour visuel et sonore (`OdorElixirEffect`). */
  const lastUse = ref<{ key: number, monId: string, baseId: string, isShiny: boolean, name: string, before: number, after: number } | null>(null)
  let seq = 0
  const dex = useShlagedexStore()
  const inventory = useInventoryStore()
  const usage = useItemUsageStore()

  const availableMons = computed(() =>
    dex.shlagemons.filter(m => !m.rarityFollowsLevel),
  )

  function open(item: Item) {
    current.value = item
    isVisible.value = true
  }

  function close() {
    isVisible.value = false
    current.value = null
  }

  /** `item` : utilisé directement depuis la fiche, sans passer par le choix du Shlagémon. */
  function useOn(mon: DexShlagemon, item?: Item) {
    if (item)
      current.value = item
    if (!current.value)
      return false
    const before = mon.rarity
    dex.applyOdorElixir(mon)
    lastUse.value = {
      key: ++seq,
      monId: mon.id,
      baseId: mon.base.id,
      isShiny: !!mon.isShiny,
      name: mon.base.name,
      before,
      after: mon.rarity,
    }
    inventory.remove(current.value.id)
    usage.markUsed(current.value.id)
    close()
    return true
  }

  return {
    current,
    isVisible,
    lastUse,
    availableMons,
    open,
    close,
    useOn,
  }
})
