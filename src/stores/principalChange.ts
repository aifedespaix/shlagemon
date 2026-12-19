import type { DexShlagemon } from '~/type/shlagemon'
import { defineStore } from 'pinia'

/**
 * Changement de Shlagémon principal à la demande du joueur.
 *
 * Si le changement fait perdre (ou retrouver) l'XP à des membres du Multi-EXP,
 * on demande confirmation en listant les deux groupes ; sinon on applique tout
 * de suite. Les changements automatiques (soins, fatigue, arène…) n'y passent pas.
 */
export const usePrincipalChangeStore = defineStore('principalChange', () => {
  const dex = useShlagedexStore()
  const multiExp = useMultiExpStore()

  const pending = ref<DexShlagemon | null>(null)
  const loses = ref<DexShlagemon[]>([])
  const gains = ref<DexShlagemon[]>([])
  let onApplied: (() => void) | undefined

  function apply(mon: DexShlagemon, done?: () => void) {
    dex.setActiveShlagemon(mon)
    done?.()
  }

  /** Demande à passer `mon` principal. Renvoie `true` si c'est fait sans confirmation. */
  function request(mon: DexShlagemon, done?: () => void): boolean {
    const impact = multiExp.principalImpact(mon)
    if (!impact.loses.length && !impact.gains.length) {
      apply(mon, done)
      return true
    }
    pending.value = mon
    loses.value = impact.loses
    gains.value = impact.gains
    onApplied = done
    return false
  }

  function clear() {
    pending.value = null
    loses.value = []
    gains.value = []
    onApplied = undefined
  }

  function confirm() {
    const mon = pending.value
    const done = onApplied
    clear()
    if (mon)
      apply(mon, done)
  }

  function cancel() {
    clear()
  }

  return {
    pending,
    loses,
    gains,
    request,
    confirm,
    cancel,
  }
})
