import type { DexShlagemon } from '~/type/shlagemon'
import { defineStore } from 'pinia'

/** One side of the fight, as shown by the HP strip. */
export interface BattleHudSide {
  mon: DexShlagemon
  hp: number
  maxHp: number
}

export interface BattleHudState {
  player: BattleHudSide
  enemy: BattleHudSide
  capturing: boolean
}

/**
 * Live state of the fight on screen, published by `battle/Round.vue`.
 *
 * The HP live in the round's own refs; this store lets the strip shown over an
 * expanded tool panel read them while the scene is covered. `null` when no
 * fight is mounted (between two fights, in a village…).
 */
export const useBattleHudStore = defineStore('battleHud', () => {
  const current = shallowRef<BattleHudState | null>(null)

  function publish(state: BattleHudState): void {
    current.value = state
  }

  function clear(): void {
    current.value = null
  }

  return { current, publish, clear }
})
