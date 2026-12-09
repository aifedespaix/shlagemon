import { defineStore } from 'pinia'
import { allShlagemons } from '~/data/shlagemons'
import { buildLineageIndex, getLineageStatus, knownSpeciesIds } from '~/utils/lineage'

/**
 * Avancement du joueur dans les lignées évolutives : une lignée est complète
 * quand chacune de ses espèces est présente dans le Shlagédex.
 */
export const useLineageStore = defineStore('lineage', () => {
  const dex = useShlagedexStore()
  const index = buildLineageIndex(allShlagemons)
  const ownedIds = computed(() => new Set(dex.shlagemons.map(m => m.base.id)))

  /** Espèces découvertes (possédées, battues, pré-évolutions de possédées). */
  const knownIds = computed(() => knownSpeciesIds(
    allShlagemons,
    ownedIds.value,
    dex.shlagemons.flatMap(m => m.defeatedSpecies ?? []),
  ))

  /** État de la lignée de l'espèce `baseId` (réactif au Shlagédex). */
  function statusOf(baseId: string) {
    return getLineageStatus(baseId, ownedIds.value, index)
  }

  return { ownedIds, knownIds, statusOf }
})
