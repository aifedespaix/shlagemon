import { defineStore } from 'pinia'

/** État d'écran des quêtes (non sauvegardé) : modale de détails et « Y aller ». */
export const useQuestDetailStore = defineStore('questDetail', () => {
  const id = ref<string | null>(null)
  /** Départ qui attend la confirmation d'abandon. */
  const leaving = shallowRef<(() => void) | null>(null)
  /** Où en est le combat de dresseur à l'écran. */
  const trainerStage = ref<'before' | 'battle' | 'after'>('before')
  function open(quest: string) {
    id.value = quest
  }
  function close() {
    id.value = null
  }
  return {
    id,
    leaving,
    trainerStage,
    open,
    close,
  }
})
