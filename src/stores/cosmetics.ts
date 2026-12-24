import { defineStore } from 'pinia'
import { cosmetics, DEFAULT_CARD_BACK } from '~/data/cosmetics'

/** Cosmétiques gagnés et dos de carte choisi (liste bornée par le catalogue). */
export const useCosmeticsStore = defineStore('cosmetics', () => {
  const owned = ref<Record<string, true>>({})
  const cardBack = ref(DEFAULT_CARD_BACK)

  function unlock(id: string) {
    if (cosmetics.some(c => c.id === id))
      owned.value = { ...owned.value, [id]: true }
  }

  const hasCardBack = (back: string) => back === DEFAULT_CARD_BACK || !!owned.value[`back-${back}`]

  function reset() {
    owned.value = {}
    cardBack.value = DEFAULT_CARD_BACK
  }

  return {
    owned,
    cardBack,
    unlock,
    hasCardBack,
    reset,
  }
}, {
  persist: true,
})
