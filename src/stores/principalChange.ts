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
  /** Principal qui prendra la main à la fin du combat en cours. */
  const queued = ref<DexShlagemon | null>(null)

  function apply(mon: DexShlagemon, done?: () => void) {
    queued.value = null
    // Choisi à la main : l'équipe automatique ne le remplacera pas.
    if (dex.activeShlagemon?.id !== mon.id)
      useMultiExpAutoStore().applied = false
    dex.setActiveShlagemon(mon)
    // Choisi à la main pendant une arène : c'est lui qu'on garde en sortant.
    const arena = useArenaStore()
    if (arena.mainBeforeArena)
      arena.mainBeforeArena = mon.id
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

  /**
   * Change de principal sans couper un combat sauvage : changer relance le
   * combat et l'ennemi (même shiny) serait perdu. Renvoie `true` si c'est
   * immédiat, `false` si le changement attend la fin du combat.
   */
  function requestAfterFight(mon: DexShlagemon): boolean {
    if (dex.activeShlagemon?.id === mon.id) {
      queued.value = null
      return true
    }
    if (useMainPanelStore().current === 'battle') {
      queued.value = mon
      return false
    }
    dex.setActiveShlagemon(mon)
    return true
  }

  /** Applique le changement en attente (fin de combat, capture, départ du combat). */
  function flushQueued() {
    const mon = queued.value
    queued.value = null
    if (mon && !mon.busy && dex.shlagemons.some(m => m.id === mon.id) && !useFatigueStore().exhausted(mon))
      dex.setActiveShlagemon(mon)
  }

  function cancelQueued() {
    queued.value = null
  }

  watch(() => useMainPanelStore().current, (panel) => {
    if (panel !== 'battle')
      flushQueued()
  })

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
    queued,
    request,
    requestAfterFight,
    flushQueued,
    cancelQueued,
    confirm,
    cancel,
  }
})
