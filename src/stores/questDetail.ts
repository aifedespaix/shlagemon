import { defineStore } from 'pinia'

/** Quête affichée dans la modale de détails (non sauvegardé). */
export const useQuestDetailStore = defineStore('questDetail', () => {
  const id = ref<string | null>(null)
  function open(quest: string) {
    id.value = quest
  }
  function close() {
    id.value = null
  }
  return {
    id,
    open,
    close,
  }
})
