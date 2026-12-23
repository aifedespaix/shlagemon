import type { FestivalId } from '~/type/festival'
import { defineStore } from 'pinia'
import { festivalById, festivals } from '~/data/festivals'
import { activeEdition, editionOf } from '~/utils/festivalCalendar'

export interface FestivalProgress {
  /** Compteurs relevés au début : la progression est la différence. */
  baseline: Record<string, number>
  claimed: Record<string, true>
}

export const useFestivalStore = defineStore('festival', () => {
  const editions = ref<Record<string, FestivalProgress>>({})
  /** Fête imposée pour les essais (console ou dev), jamais sauvegardée. */
  const forced = ref<FestivalId | null>(null)
  const now = ref(Date.now())

  const edition = computed(() => {
    const festival = forced.value
      ? festivalById(forced.value)
      : undefined
    return festival
      ? editionOf(festival, new Date(now.value).getFullYear())
      : activeEdition(festivals, now.value)
  })

  /** Multiplicateur de la fête en cours, 1 sans fête. */
  function bonus(kind: 'dollars' | 'xp' | 'shiny'): number {
    return edition.value?.festival.bonus?.[kind] ?? 1
  }

  function reset() {
    editions.value = {}
    forced.value = null
  }

  return {
    editions,
    forced,
    now,
    edition,
    bonus,
    reset,
  }
}, {
  persist: {
    pick: ['editions'],
  },
})
