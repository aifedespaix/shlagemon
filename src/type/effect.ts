import type { Stoppable } from '@vueuse/core'

export interface ActiveEffect {
  id: number
  type: 'attack' | 'defense' | 'xp' | 'vitality' | 'capture'
  percent: number
  icon?: string
  iconClass?: string
  expiresAt: number
  /** Durée (ms) de référence de la barre de progression : temps restant au dernier ajout + durée ajoutée. */
  total?: number
  /** @deprecated No longer used, kept for save compatibility */
  amount?: number
  timeout?: Stoppable | undefined
}
