import { defineStore } from 'pinia'

export type DeckSort = 'number' | 'name' | 'type'

export const useDeckFilterStore = defineStore('deckFilter', () => {
  const search = ref('')
  const sortBy = ref<DeckSort>('number')

  function reset() {
    search.value = ''
    sortBy.value = 'number'
  }

  return { search, sortBy, reset }
}, {
  persist: true,
})
