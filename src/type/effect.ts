import type { Stoppable } from '@vueuse/core'

export interface ActiveEffect {
  id: number
  type: 'attack' | 'defense' | 'xp' | 'vitality' | 'capture' | 'heal'
  percent: number
  icon?: string
  iconClass?: string
  expiresAt: number
  /** Durée (ms) de référence de la barre de progression : temps restant au dernier ajout + durée ajoutée. */
  total?: number
  /** Potions restantes (pastille de soin d'un adversaire) ; sinon plus utilisé, gardé pour les anciennes sauvegardes. */
  amount?: number
  /** Pastille sans minuteur (potions des dresseurs adverses). */
  permanent?: boolean
  timeout?: Stoppable | undefined
}
