import type { PcLockedApp } from '~/data/pc/unlocks'
import { defineStore } from 'pinia'
import { isLockedApp } from '~/data/pc/unlocks'

/**
 * Applications du PC déjà arrivées. Elles restent acquises même si le niveau
 * redescend. La condition d'arrivée est lue par `composables/usePcApps`.
 */
export const usePcAppsStore = defineStore('pcApps', () => {
  const unlocked = ref<Partial<Record<PcLockedApp, true>>>({})
  /** Arrivées et pas encore ouvertes : elles portent la pastille « Nouveau ». */
  const unseen = ref<Partial<Record<PcLockedApp, true>>>({})
  /** La sauvegarde existante a été relue une première fois (sans annonce). */
  const initialised = ref(false)

  /** Les applications qui ne dépendent d'aucun village sont toujours ouvertes. */
  function isOpen(id: string): boolean {
    return !isLockedApp(id) || !!unlocked.value[id]
  }

  /** @returns Les applications à annoncer (aucune au premier passage). */
  function record(open: readonly PcLockedApp[]): PcLockedApp[] {
    const fresh = open.filter(id => !unlocked.value[id])
    const silent = !initialised.value
    initialised.value = true
    for (const id of fresh) {
      unlocked.value[id] = true
      if (!silent)
        unseen.value[id] = true
    }
    return silent
      ? []
      : fresh
  }

  function markSeen(id: string) {
    if (isLockedApp(id) && unseen.value[id])
      delete unseen.value[id]
  }

  function reset() {
    unlocked.value = {}
    unseen.value = {}
    initialised.value = false
  }

  return {
    unlocked,
    unseen,
    initialised,
    isOpen,
    record,
    markSeen,
    reset,
  }
}, {
  persist: {
    pick: ['unlocked', 'unseen', 'initialised'],
  },
})
