import type { BaseShlagemon } from '~/type/shlagemon'
import { defineStore } from 'pinia'
import { merdantBoss } from '~/data/finalBoss'
import { allShlagemons } from '~/data/shlagemons'
import { buildFinalBossQueue, FINAL_BOSS_CHECKPOINT_EVERY, lastCheckpoint } from '~/utils/finalBoss'

/**
 * Progression du boss final : tout le Shlagédex chromatique niveau 200 /
 * rareté 200, un par un, puis le Professeur Merdant. La progression est
 * sauvegardée avec un point de sauvegarde tous les 25 adversaires : l'équipe y
 * est soignée, et une défaite y ramène.
 *
 * Quitter ou recharger en plein combat ne change rien : la reprise se fait sur
 * le même adversaire, les K.O. restent K.O. et les blessés restent blessés.
 */
export const useFinalBossStore = defineStore('finalBoss', () => {
  const dex = useShlagedexStore()

  const queue = ref<string[]>([])
  /** Nombre d'adversaires déjà battus (donc index de l'adversaire en cours). */
  const index = ref(0)
  /** Shlagémons du joueur K.O. depuis le dernier point de sauvegarde. */
  const knockedOut = ref<string[]>([])
  const status = ref<'idle' | 'running' | 'won'>('idle')
  /** PV restants des Shlagémons passés au combat depuis le dernier soin. */
  const hp = ref<Record<string, number>>({})
  /** Combat affiché à l'écran (non sauvegardé). */
  const fighting = ref(false)
  const isFighting = computed(() => fighting.value)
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

  function setFighting(value: boolean) {
    fighting.value = value
  }

  /**
   * Note les PV d'un combattant. Ils ne font que descendre : les soins
   * automatiques hors du combat (changement de zone) ne comptent pas.
   */
  function rememberHp(id: string, value: number) {
    hp.value[id] = Math.max(0, Math.min(value, hp.value[id] ?? value))
    if (value <= 0)
      markKnockedOut(id)
  }

  /** PV rendus par une potion pendant le combat. */
  function recordHeal(id: string, amount: number) {
    if (fighting.value && id in hp.value)
      hp.value[id] += amount
  }

  /** Remet l'équipe dans l'état où le combat a été quitté. */
  function restoreTeam() {
    for (const mon of dex.shlagemons) {
      mon.hpCurrent = isKnockedOut(mon.id)
        ? 0
        : Math.min(dex.maxHp(mon), hp.value[mon.id] ?? dex.maxHp(mon))
    }
  }

  /** Soigne toute l'équipe et rend les K.O. sélectionnables. */
  function healTeam() {
    for (const mon of dex.shlagemons)
      mon.hpCurrent = dex.maxHp(mon)
    knockedOut.value = []
    hp.value = {}
  }

  /**
   * Lance ou reprend le combat. Une tentative en cours reprend telle quelle ;
   * après une défaite (ou si toute l'équipe est K.O.), on repart du dernier point
   * de sauvegarde, équipe soignée.
   */
  function begin() {
    const expected = buildFinalBossQueue(allShlagemons)
    const outdated = queue.value.length !== expected.length || status.value === 'won'
    if (outdated) {
      queue.value = expected
      index.value = 0
    }
    const resume = !outdated
      && status.value === 'running'
      && dex.shlagemons.some(mon => !isKnockedOut(mon.id))
    status.value = 'running'
    if (resume) {
      restoreTeam()
      return
    }
    index.value = lastCheckpoint(index.value)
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
    hp.value = {}
    fighting.value = false
    status.value = 'idle'
    fast.value = false
    attempts.value = 0
    bestIndex.value = 0
  }

  return {
    queue,
    index,
    knockedOut,
    hp,
    isFighting,
    setFighting,
    rememberHp,
    recordHeal,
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
