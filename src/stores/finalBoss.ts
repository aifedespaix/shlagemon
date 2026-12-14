import type { BaseShlagemon } from '~/type/shlagemon'
import { defineStore } from 'pinia'
import { merdantBoss } from '~/data/finalBoss'
import { allShlagemons } from '~/data/shlagemons'
import { buildFinalBossQueue, FINAL_BOSS_CHECKPOINT_EVERY, lastCheckpoint } from '~/utils/finalBoss'

/**
 * Progression du boss final : tout le Shlagédex chromatique niveau 200 /
 * rareté 200, un par un, puis le Professeur Merdant. La progression est
 * sauvegardée (reprise après rechargement) avec un point de sauvegarde tous
 * les 25 adversaires : l'équipe y est soignée, et une défaite y ramène.
 */
export const useFinalBossStore = defineStore('finalBoss', () => {
  const dex = useShlagedexStore()

  const queue = ref<string[]>([])
  /** Nombre d'adversaires déjà battus (donc index de l'adversaire en cours). */
  const index = ref(0)
  /** Shlagémons du joueur K.O. depuis le dernier point de sauvegarde. */
  const knockedOut = ref<string[]>([])
  const status = ref<'idle' | 'running' | 'won'>('idle')
  /** Combat accéléré (×2). */
  const fast = ref(false)
  const attempts = ref(0)
  const bestIndex = ref(0)

  const bases = Object.fromEntries([...allShlagemons, merdantBoss].map(b => [b.id, b])) as Record<string, BaseShlagemon>

  const total = computed(() => queue.value.length)
  const checkpoint = computed(() => lastCheckpoint(index.value))
  const currentBase = computed<BaseShlagemon | null>(() => bases[queue.value[index.value]] ?? null)
  const isFinal = computed(() => index.value >= total.value - 1)

  function isKnockedOut(id: string) {
    return knockedOut.value.includes(id)
  }

  function markKnockedOut(id: string) {
    if (!isKnockedOut(id))
      knockedOut.value.push(id)
  }

  /** Soigne toute l'équipe et rend les K.O. sélectionnables. */
  function healTeam() {
    for (const mon of dex.shlagemons)
      mon.hpCurrent = dex.maxHp(mon)
    knockedOut.value = []
  }

  /** Lance ou reprend : repart du dernier point de sauvegarde, équipe soignée. */
  function begin() {
    const expected = buildFinalBossQueue(allShlagemons)
    if (queue.value.length !== expected.length || status.value === 'won') {
      queue.value = expected
      index.value = 0
    }
    index.value = lastCheckpoint(index.value)
    status.value = 'running'
    attempts.value += 1
    healTeam()
  }

  /** Adversaire vaincu. Renvoie `true` si c'était le dernier (Merdant). */
  function advance(): boolean {
    index.value += 1
    bestIndex.value = Math.max(bestIndex.value, index.value)
    if (index.value >= total.value) {
      status.value = 'won'
      return true
    }
    if (index.value % FINAL_BOSS_CHECKPOINT_EVERY === 0)
      healTeam()
    return false
  }

  /** Équipe à terre : retour au point de sauvegarde. */
  function defeat() {
    index.value = lastCheckpoint(index.value)
    status.value = 'idle'
    healTeam()
  }

  function reset() {
    queue.value = []
    index.value = 0
    knockedOut.value = []
    status.value = 'idle'
    fast.value = false
    attempts.value = 0
    bestIndex.value = 0
  }

  return {
    queue,
    index,
    knockedOut,
    status,
    fast,
    attempts,
    bestIndex,
    total,
    checkpoint,
    currentBase,
    isFinal,
    isKnockedOut,
    markKnockedOut,
    healTeam,
    begin,
    advance,
    defeat,
    reset,
  }
}, {
  persist: true,
})
