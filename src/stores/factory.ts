import type { DexShlagemon } from '~/type/shlagemon'
import type { ImplantId } from '~/utils/implants'
import { defineStore } from 'pinia'
import { implantBatchCost, implantTotal, maxAffordable } from '~/utils/implants'

/** Outcome of an implant purchase. */
export type ImplantPurchase
  = | { ok: true, levels: number, cost: number, level: number }
    | { ok: false, reason: 'insufficient_funds' | 'invalid' }

/**
 * Étron Muscle's Giga-Usine, in the Giga Schlag village: the end-game money
 * sink. Implant levels live on each Shlagémon (`DexShlagemon.implants`), so
 * they follow it through saves and evolutions; this store only spends the
 * money and keeps the player's factory records.
 */
export const useFactoryStore = defineStore('factory', () => {
  const game = useGameStore()
  const dex = useShlagedexStore()

  /** Shlagidolars spent at the factory, all time. */
  const totalSpent = ref(0)
  /** Implant levels bought, all time. */
  const totalLevels = ref(0)
  /** Whether Étron already gave his welcome speech. */
  const introSeen = ref(false)

  /** Current level of one implant of a Shlagémon. */
  function levelOf(mon: DexShlagemon, id: ImplantId): number {
    return mon.implants?.[id] ?? 0
  }

  /**
   * Buy implant levels for a Shlagémon.
   *
   * @param mon - Shlagémon receiving the implant.
   * @param id - Implant to upgrade.
   * @param count - Levels to buy, or `'max'` for as many as the wallet allows.
   */
  function buy(mon: DexShlagemon, id: ImplantId, count: number | 'max'): ImplantPurchase {
    const level = levelOf(mon, id)
    const batch = count === 'max'
      ? maxAffordable(level, game.shlagidolar)
      : {
          count: Math.floor(count),
          cost: implantBatchCost(level, Math.floor(count)),
        }
    if (!Number.isFinite(batch.count) || batch.count < 0)
      return { ok: false, reason: 'invalid' }
    if (batch.count === 0 || batch.cost > game.shlagidolar)
      return { ok: false, reason: 'insufficient_funds' }

    const hpBefore = dex.maxHp(mon)
    game.addShlagidolar(-batch.cost, { source: 'shop' })
    mon.implants = { ...mon.implants, [id]: level + batch.count }
    if (id === 'vitality') {
      // Keep the share of HP left, so a wounded Shlagémon is not fully healed.
      const ratio = hpBefore > 0
        ? mon.hpCurrent / hpBefore
        : 1
      mon.hpCurrent = Math.round(dex.maxHp(mon) * ratio)
    }
    totalSpent.value += batch.cost
    totalLevels.value += batch.count
    return {
      ok: true,
      levels: batch.count,
      cost: batch.cost,
      level: level + batch.count,
    }
  }

  /** Total implant levels of a Shlagémon (shown as a badge). */
  function totalOf(mon: DexShlagemon): number {
    return implantTotal(mon.implants)
  }

  function markIntroSeen() {
    introSeen.value = true
  }

  function reset() {
    totalSpent.value = 0
    totalLevels.value = 0
    introSeen.value = false
  }

  return {
    totalSpent,
    totalLevels,
    introSeen,
    levelOf,
    totalOf,
    buy,
    markIntroSeen,
    reset,
  }
}, {
  persist: {
    pick: ['totalSpent', 'totalLevels', 'introSeen'],
  },
})
