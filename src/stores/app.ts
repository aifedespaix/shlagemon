import { defineStore } from 'pinia'

/**
 * Global application state.
 * Tracks whether stores have finished hydrating so the UI can display
 * a loading indicator while initializing.
 */
export const useAppStore = defineStore('app', () => {
  const isReady = ref(false)

  /**
   * Hors de la page de jeu (lancement, accueil, autres pages) : la musique de la
   * zone ne doit pas s'y entendre. Tenu à jour par `modules/gameEntry.ts` ; faux
   * par défaut pour les tests, qui tournent sans routeur.
   */
  const outOfGame = ref(false)

  function setReady(value = true) {
    isReady.value = value
  }

  return { isReady, outOfGame, setReady }
})
