import type { BaseShlagemon, DexShlagemon } from '~/type'
import { defineStore } from 'pinia'
import { i18n } from '~/modules/i18n'
import { toast } from '~/modules/toast'
import { openShlagemonAction } from '~/utils/notificationActions'

/** Scène plein écran jouée après l'acceptation d'une évolution. */
export interface EvolutionScene {
  from: BaseShlagemon
  to: BaseShlagemon
  shiny: boolean
  ultra: boolean
  /** Version courte (bandeau) pour les évolutions suivantes d'une série. */
  express: boolean
  /** Rang et taille de la série, figés à l'acceptation (la file avance ensuite). */
  rank: number
  total: number
}

interface EvolutionRequest {
  mon: DexShlagemon
  to: BaseShlagemon
  resolve: (v: boolean) => void
}

export const useEvolutionStore = defineStore('evolution', () => {
  const queue = ref<EvolutionRequest[]>([])
  const pending = computed(() => queue.value[0] || null)
  const isVisible = computed(() => pending.value !== null)
  /** Demandes déjà traitées dans la série en cours (remis à 0 quand la file se vide). */
  const handled = ref(0)
  /** Rang de la demande affichée dans la série (1-based). */
  const position = computed(() => handled.value + 1)
  /** Taille de la série en cours : traitées + en attente. */
  const total = computed(() => handled.value + queue.value.length)
  const audio = useAudioStore()
  /** Scène en cours (écran à part), `null` quand rien ne se joue. */
  const scene = ref<EvolutionScene | null>(null)
  /** Évolutions mises en attente pendant un combat, une arène ou un mini-jeu. */
  const held = ref<Array<{ monId: string, run: () => Promise<void> }>>([])
  const heldCount = computed(() => held.value.length)

  /**
   * Une évolution (question ou scène) ou une scène d'ultra shiny est à l'écran :
   * le jeu se met en pause (pas de nouveau combat, pas d'attaque) pour ne rien
   * rater, un shiny par exemple.
   */
  const blocking = computed(() => isVisible.value
    || scene.value !== null
    || useUltraSceneStore().current !== null)

  /** Se résout quand plus rien ne bloque (tout de suite si c'est déjà le cas). */
  function waitCalm(): Promise<void> {
    if (!blocking.value)
      return Promise.resolve()
    return new Promise((resolve) => {
      const stop = watch(blocking, (b) => {
        if (!b) {
          stop()
          resolve()
        }
      })
    })
  }

  /**
   * Un moment où l'on n'interrompt pas le joueur : combat de dresseur, arène,
   * mini-jeu, dialogue. Le panneau « battle » (zone sauvage) reste affiché en
   * permanence pendant l'enchaînement des combats : il ne compte pas, sinon
   * l'évolution resterait en attente tant que le joueur ne quitte pas la zone.
   */
  const busy = computed(() => {
    try {
      return useMainPanelStore().current === 'trainerBattle'
        || useArenaStore().inBattle
        || useMiniGameStore().currentId !== null
        || useDialogStore().isDialogVisible
    }
    catch {
      return false
    }
  })
  let flushing = false

  /**
   * Queue an evolution request for the given Shlagémon.
   *
   * A Shlagémon already waiting in the queue is not queued twice, but nothing
   * else is ever dropped: requests are shown one after the other, in order,
   * and neither accepting nor refusing one affects the others.
   *
   * @param mon - The Shlagémon that might evolve.
   * @param to - The target base form after evolution.
   * @returns Promise resolving to `true` when the evolution was accepted by the
   * user, `false` otherwise.
   */
  function requestEvolution(mon: DexShlagemon, to: BaseShlagemon) {
    if (queue.value.some(req => req.mon.id === mon.id))
      return Promise.resolve(false)
    return new Promise<boolean>((resolve) => {
      queue.value.push({ mon, to, resolve })
      if (queue.value.length === 1)
        audio.playSfx('evolution')
    })
  }

  /**
   * Met une évolution en attente si le joueur est occupé. `run` reprend la
   * demande normalement (question, scène, application) quand le calme revient.
   *
   * @returns `true` quand l'évolution a été mise en attente.
   */
  function holdIfBusy(mon: DexShlagemon, run: () => Promise<void>): boolean {
    if (!busy.value)
      return false
    if (!held.value.some(h => h.monId === mon.id)) {
      held.value.push({ monId: mon.id, run })
      watchBusy()
      toast(i18n.global.t('stores.evolution.held', {
        name: i18n.global.t(mon.base.name),
      }), {
        category: 'shlagemon',
        level: 1,
        action: openShlagemonAction(mon),
      })
    }
    return true
  }

  async function flush() {
    if (flushing)
      return
    flushing = true
    try {
      // Laisse finir les messages de fin de combat avant d'ouvrir l'écran.
      await new Promise(r => setTimeout(r, 1200))
      // Toutes en file d'un coup : elles forment une série, avec un vrai compteur.
      while (held.value.length && !busy.value)
        await Promise.all(held.value.splice(0).map(item => item.run()))
    }
    finally {
      flushing = false
    }
  }

  // Surveillé à la première mise en attente seulement : évaluer `busy` à la
  // création du store lirait d'autres stores encore en cours d'initialisation.
  let watching = false
  function watchBusy() {
    if (watching)
      return
    watching = true
    watch(busy, (b) => {
      if (!b && held.value.length)
        void flush()
    })
  }

  function endScene() {
    scene.value = null
    // Son de la question suivante : après la scène, pas par-dessus.
    if (pending.value)
      audio.playSfx('evolution')
  }

  function next() {
    queue.value.shift()
    handled.value += 1
    if (!pending.value)
      handled.value = 0
    else if (!scene.value)
      audio.playSfx('evolution')
  }

  function accept() {
    if (pending.value) {
      const mon = pending.value.mon
      scene.value = {
        from: mon.base,
        to: pending.value.to,
        shiny: mon.isShiny,
        ultra: !!mon.isUltra,
        express: position.value > 1,
        rank: position.value,
        total: total.value,
      }
      audio.playSfx('evolued')
      pending.value.resolve(true)
      next()
    }
  }

  function reject() {
    if (pending.value) {
      pending.value.mon.allowEvolution = false
      pending.value.resolve(false)
      next()
    }
  }

  return {
    pending,
    isVisible,
    position,
    total,
    requestEvolution,
    scene,
    endScene,
    heldCount,
    blocking,
    waitCalm,
    holdIfBusy,
    accept,
    reject,
  }
})
