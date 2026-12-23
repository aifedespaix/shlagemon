import type { Combo } from '~/data/combos'
import type { DexShlagemon } from '~/type/shlagemon'
import { defineStore } from 'pinia'
import { activeCombos, combos } from '~/data/combos'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { isNightAt } from '~/utils/weather'

/** Mélanges secrets : ce qui agit sur un combattant et ce que le joueur a déjà trouvé. */
export const useCombosStore = defineStore('combos', () => {
  const dex = useShlagedexStore()

  /** Mélange trouvé → date de la découverte (ms). */
  const discovered = ref<Record<string, number>>({})
  /** Carnet ouvert. */
  const isBookOpen = ref(false)

  /** Mélanges que `mon` déclenche maintenant. */
  function activeFor(mon: DexShlagemon | null | undefined): Combo[] {
    if (!mon)
      return []
    const bar = useBarStore()
    return activeCombos({
      heldItemId: mon.heldItemId,
      types: mon.base.types.map(t => t.id),
      drunkLevel: bar.drunkLevel,
      attackPotion: !dex.effectsSuspended && !!dex.effects?.some(e => e.type === 'attack'),
      night: isNightAt(),
    })
  }

  /** Comme `activeFor`, pour un combat : ce qui agit est découvert (et annoncé une fois). */
  function use(mon: DexShlagemon | null | undefined): Combo[] {
    const active = activeFor(mon)
    for (const combo of active) {
      if (discovered.value[combo.id])
        continue
      discovered.value[combo.id] = Date.now()
      toast.success(i18n.global.t('stores.combos.discovered', {
        name: i18n.global.t(combo.name),
      }), {
        category: 'shlagemon',
        level: 2,
      })
    }
    return active
  }

  const count = computed(() => combos.filter(c => discovered.value[c.id]).length)

  function openBook() {
    isBookOpen.value = true
  }

  function reset() {
    discovered.value = {}
    isBookOpen.value = false
  }

  return {
    discovered,
    isBookOpen,
    count,
    activeFor,
    use,
    openBook,
    reset,
  }
}, {
  persist: {
    pick: ['discovered'],
  },
})
