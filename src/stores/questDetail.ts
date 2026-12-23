import { defineStore } from 'pinia'

/** État d'écran des quêtes (non sauvegardé) : modale de détails et « Y aller ». */
export const useQuestDetailStore = defineStore('questDetail', () => {
  const id = ref<string | null>(null)
  /** Départ qui attend la confirmation d'abandon. */
  const leaving = shallowRef<(() => void) | null>(null)
  /** Une partie d'un jeu du PC est entamée (déclaré par sa coque). */
  const pcGameDirty = ref(false)
  function open(quest: string) {
    id.value = quest
  }
  function close() {
    id.value = null
  }
  return {
    id,
    leaving,
    pcGameDirty,
    open,
    close,
  }
})
