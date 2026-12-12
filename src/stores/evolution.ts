import type { BaseShlagemon, DexShlagemon } from '~/type'
import { defineStore } from 'pinia'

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

  function next() {
    queue.value.shift()
    handled.value += 1
    if (pending.value)
      audio.playSfx('evolution')
    else
      handled.value = 0
  }

  function accept() {
    if (pending.value) {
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
    accept,
    reject,
  }
})
