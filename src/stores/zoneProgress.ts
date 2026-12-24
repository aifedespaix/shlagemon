import { defineStore } from 'pinia'

/** Wins needed in a wild zone before its king accepts a fight. */
export const FIGHTS_BEFORE_KING = 10
/** Au-delà, un roi ne monte plus : ni en force, ni en butin. */
export const KING_REMATCH_MAX = 5

export const useZoneProgressStore = defineStore('zoneProgress', () => {
  const wins = ref<Record<string, number>>({})
  const fightsBeforeKing = FIGHTS_BEFORE_KING
  const kingsDefeated = ref<Record<string, boolean>>({})
  /** Revanches gagnées par zone, plafonnées à `KING_REMATCH_MAX`. */
  const rematches = ref<Record<string, number>>({})
  const arenasCompleted = ref<Record<string, boolean>>({})
  /** Plus haut palier de Défi réussi par arène (0 = aucun, 3 = max). */
  const challengeCleared = ref<Record<string, number>>({})
  const lastEncounters = ref<Record<string, string[]>>({})
  const encounterCounts = ref<Record<string, number>>({})

  function addWin(id: string) {
    wins.value[id] = (wins.value[id] || 0) + 1
  }

  function getWins(id: string) {
    return wins.value[id] || 0
  }

  function canFightKing(id: string) {
    return getWins(id) >= fightsBeforeKing
  }

  function defeatKing(id: string) {
    kingsDefeated.value[id] = true
  }

  function isKingDefeated(id: string) {
    return !!kingsDefeated.value[id]
  }

  function getRematches(id: string) {
    return rematches.value[id] || 0
  }

  function winRematch(id: string) {
    rematches.value[id] = Math.min(KING_REMATCH_MAX, getRematches(id) + 1)
  }

  function completeArena(id: string) {
    arenasCompleted.value[id] = true
  }

  function getChallengeCleared(id: string) {
    return challengeCleared.value[id] || 0
  }

  function clearChallenge(id: string, tier: number) {
    challengeCleared.value[id] = Math.max(getChallengeCleared(id), tier)
  }

  /** Palier proposé par défaut : le premier non réussi, sinon le plus haut. */
  function nextChallenge(id: string) {
    return Math.min(getChallengeCleared(id) + 1, 3)
  }

  function registerEncounter(zoneId: string, monId: string) {
    encounterCounts.value[zoneId] = (encounterCounts.value[zoneId] || 0) + 1
    const list = lastEncounters.value[zoneId] || []
    list.push(monId)
    while (list.length > 3)
      list.shift()
    lastEncounters.value[zoneId] = list
  }

  function getEncounterCount(zoneId: string) {
    return encounterCounts.value[zoneId] || 0
  }

  function streakExceeded(zoneId: string, monId: string) {
    const list = lastEncounters.value[zoneId]
    return list?.length >= 3
      && list[list.length - 1] === monId
      && list[list.length - 2] === monId
      && list[list.length - 3] === monId
  }

  function isArenaCompleted(id: string) {
    return !!arenasCompleted.value[id]
  }

  function reset() {
    wins.value = {}
    kingsDefeated.value = {}
    rematches.value = {}
    arenasCompleted.value = {}
    challengeCleared.value = {}
  }

  return {
    wins,
    kingsDefeated,
    rematches,
    getRematches,
    winRematch,
    fightsBeforeKing,
    arenasCompleted,
    challengeCleared,
    getChallengeCleared,
    clearChallenge,
    nextChallenge,
    encounterCounts,
    lastEncounters,
    addWin,
    getWins,
    canFightKing,
    defeatKing,
    isKingDefeated,
    completeArena,
    isArenaCompleted,
    registerEncounter,
    getEncounterCount,
    streakExceeded,
    reset,
  }
}, {
  persist: true,
})
