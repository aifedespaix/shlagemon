import { defineStore } from 'pinia'
import { shallowRef } from 'vue'

/** Ce qu'un écran demande de confirmer avant qu'on le quitte (partie en cours). */
export interface VillageExitGuard {
  title: string
  text: string
  confirmLabel: string
  stayLabel: string
  /** Appelé à la confirmation, avant de partir (ex. abandonner le duel). */
  beforeLeave?: () => void
}

/**
 * Sortie d'un lieu vers le village (bouton « Village », geste retour, Échap).
 * Un écran avec une partie en cours enregistre une garde (`useVillageExitGuard`) :
 * la sortie passe alors par une confirmation.
 */
export const useVillageExitStore = defineStore('villageExit', () => {
  const guards = shallowRef<(() => VillageExitGuard | null)[]>([])
  const pending = shallowRef<{ guard: VillageExitGuard, leave: () => void } | null>(null)

  /** Sortie du lieu affiché, donnée par son panneau. */
  const exit = shallowRef<(() => void) | null>(null)

  function register(guard: () => VillageExitGuard | null): () => void {
    guards.value = [...guards.value, guard]
    return () => {
      guards.value = guards.value.filter(g => g !== guard)
      if (!guards.value.length)
        pending.value = null
    }
  }

  function request(leave: () => void): void {
    for (let i = guards.value.length - 1; i >= 0; i--) {
      const guard = guards.value[i]()
      if (guard) {
        pending.value = { guard, leave }
        return
      }
    }
    leave()
  }

  function confirm(): void {
    const current = pending.value
    pending.value = null
    current?.guard.beforeLeave?.()
    current?.leave()
  }

  function cancel(): void {
    pending.value = null
  }

  return {
    pending,
    exit,
    register,
    request,
    confirm,
    cancel,
  }
})
