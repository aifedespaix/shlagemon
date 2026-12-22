import type { BaseShlagemon } from '~/type/shlagemon'
import { defineStore } from 'pinia'
import { merdantBoss } from '~/data/finalBoss'
import { allShlagemons } from '~/data/shlagemons'
import { buildFinalBossQueue, FINAL_BOSS_CHECKPOINT_EVERY, FINAL_BOSS_HEALS_PER_STRETCH, lastCheckpoint } from '~/utils/finalBoss'

/**
 * Progression du boss final : tout le Shlagédex chromatique niveau 200 /
 * rareté 200, un par un, puis le Professeur Merdant. Guerre d'usure : un
 * Shlagémon K.O. le reste jusqu'au bout. Tous les 25 adversaires, point de
 * sauvegarde : les survivants sont soignés et les potions de soin rechargées.
 * Une défaite ramène à ce point, avec les survivants qu'on avait alors.
 *
 * Quitter ou recharger en plein combat ne change rien : la reprise se fait sur
 * le même adversaire, les K.O. restent K.O. et les blessés restent blessés.
 */
export const useFinalBossStore = defineStore('finalBoss', () => {
  const dex = useShlagedexStore()

  const queue = ref<string[]>([])
  /** Nombre d'adversaires déjà battus (donc index de l'adversaire en cours). */
  const index = ref(0)
  /** Shlagémons du joueur K.O. depuis le début de la tentative. */
  const knockedOut = ref<string[]>([])
  /** K.O. au dernier point de sauvegarde : ce qu'une défaite restaure. */
  const checkpointKnockedOut = ref<string[]>([])
  /** Potions de soin encore utilisables avant le prochain point de sauvegarde. */
  const healsLeft = ref(FINAL_BOSS_HEALS_PER_STRETCH)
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
   * Note les PV d'un combattant et renvoie ceux qu'il doit avoir. Ils ne font
   * que descendre, sauf potion (voir `recordHeal`) : un soin détourné
   * (équipement, changement de zone) ne compte pas.
   */
  function rememberHp(id: string, value: number): number {
    const kept = Math.max(0, Math.min(value, hp.value[id] ?? value))
    hp.value[id] = kept
    if (value <= 0)
      markKnockedOut(id)
    return kept
  }

  function useHeal() {
    healsLeft.value = Math.max(0, healsLeft.value - 1)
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

  /** Soigne les PV et recharge les potions. Les K.O. restent K.O. */
  function refill() {
    // Vider avant de soigner : sinon le soin serait pris pour un soin détourné.
    hp.value = {}
    healsLeft.value = FINAL_BOSS_HEALS_PER_STRETCH
    for (const mon of dex.shlagemons)
      mon.hpCurrent = dex.maxHp(mon)
  }

  function hasSurvivor() {
    return dex.shlagemons.some(mon => !isKnockedOut(mon.id))
  }

  /** Abandonne la tentative : retour au premier adversaire, tout le monde debout. */
  function restart() {
    index.value = 0
    knockedOut.value = []
    checkpointKnockedOut.value = []
    status.value = 'running'
    attempts.value += 1
    refill()
  }

  /**
   * Lance ou reprend le combat. Une tentative en cours reprend telle quelle ;
   * après une défaite (ou si toute l'équipe est K.O.), on repart du dernier
   * point de sauvegarde.
   */
  function begin() {
    const expected = buildFinalBossQueue(allShlagemons)
    if (queue.value.length !== expected.length || status.value === 'won') {
      queue.value = expected
      restart()
      return
    }
    if (status.value === 'running' && hasSurvivor()) {
      restoreTeam()
      return
    }
    status.value = 'running'
    index.value = lastCheckpoint(index.value)
    knockedOut.value = [...checkpointKnockedOut.value]
    if (!hasSurvivor()) {
      restart()
      return
    }
    attempts.value += 1
    refill()
  }

  /** Adversaire vaincu. Renvoie `true` si c'était le dernier (Merdant). */
  function advance(): boolean {
    index.value += 1
    bestIndex.value = Math.max(bestIndex.value, index.value)
    if (index.value >= total.value) {
      status.value = 'won'
      return true
    }
    if (index.value % FINAL_BOSS_CHECKPOINT_EVERY === 0) {
      checkpointKnockedOut.value = [...knockedOut.value]
      refill()
    }
    return false
  }

  /** Équipe à terre : retour au point de sauvegarde. */
  function defeat() {
    index.value = lastCheckpoint(index.value)
    knockedOut.value = [...checkpointKnockedOut.value]
    status.value = 'idle'
    refill()
  }

  function reset() {
    queue.value = []
    index.value = 0
    knockedOut.value = []
    checkpointKnockedOut.value = []
    healsLeft.value = FINAL_BOSS_HEALS_PER_STRETCH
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
    checkpointKnockedOut,
    healsLeft,
    useHeal,
    restart,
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
    begin,
    advance,
    defeat,
    reset,
  }
}, {
  persist: true,
})
