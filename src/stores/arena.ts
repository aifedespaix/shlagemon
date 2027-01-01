import type { Arena, BaseShlagemon, DexShlagemon } from '~/type'
import { defineStore } from 'pinia'
import { occupations } from '~/data/villageOccupation'
import { useWildLevelStore } from '~/stores/wildLevel'
import { challengeProfile } from '~/utils/arenaChallenge'
import { cloneDexShlagemon } from '~/utils/clone'
import { applyCurrentStats, applyStats, createDexShlagemon } from '~/utils/dexFactory'
import { applyEnemyKit, rollEnemyKit } from '~/utils/enemyKit'

export type ArenaResult = 'none' | 'win' | 'lose'
export type ArenaSpeed = 1 | 2
/** Issue d'un duel, dans l'ordre des rangs. */
export type DuelResult = 'win' | 'lose'

export const useArenaStore = defineStore('arena', () => {
  const team = ref<DexShlagemon[]>([])
  const enemyTeam = ref<DexShlagemon[]>([])
  const lineup = ref<BaseShlagemon[]>([])
  const lineupDex = ref<DexShlagemon[]>([])
  const arenaData = ref<Arena | null>(null)
  const wildLevel = useWildLevelStore()
  const selections = ref<(string | null)[]>([])
  const currentIndex = ref(0)
  const result = ref<ArenaResult>('none')
  const badgeEarned = ref(false)
  const inBattle = ref(false)
  /** Résultat de chaque duel déjà joué (index = rang). */
  const duelResults = ref<DuelResult[]>([])
  /** Palier de Défi : 0 = arène normale, 1 à 4 = voir utils/arenaChallenge (4 = Anomalie). */
  const challenge = ref<0 | 1 | 2 | 3 | 4>(0)
  /** Vitesse du combat automatique. */
  const speed = ref<ArenaSpeed>(1)
  /**
   * Shlagémon principal au lancement de l'arène, rendu à la fin (victoire, défaite,
   * abandon, sortie ou rechargement). Persisté pour survivre à un rechargement.
   */
  const mainBeforeArena = ref<string | null>(null)

  /**
   * Tant qu'une arène est ouverte (préparation, combat, résultat), les potions de
   * stat sont en pause : aucun bonus, minuteurs gelés, auto-renouvellement coupé.
   * Elles repartent à la fermeture (sortie, victoire, défaite ou rechargement).
   */
  watch(() => arenaData.value !== null, (open) => {
    const dex = useShlagedexStore()
    if (open)
      dex.suspendEffects()
    else
      dex.resumeEffects()
  }, { flush: 'sync' })

  /** Le fasciste qui tient cette arène tant que son village est occupé. */
  const occupier = computed(() => {
    const occupation = Object.values(occupations).find(o => o.arena === arenaData.value?.id)
    if (!occupation || !useAnomalyStore().active || useVillageFStore().raid[occupation.mission])
      return undefined
    return occupation.keeper
  })
  /** Qui tient l'arène : le professeur, ou l'occupant. */
  const keeper = computed(() => occupier.value ?? arenaData.value?.character)

  /** Remet le Shlagémon principal d'avant l'arène, s'il existe encore. */
  function restoreMain() {
    const id = mainBeforeArena.value
    mainBeforeArena.value = null
    if (!id)
      return
    const dex = useShlagedexStore()
    const mon = dex.shlagemons.find(m => m.id === id)
    if (mon && !mon.busy && dex.activeShlagemon?.id !== id)
      dex.activeShlagemon = mon
  }

  function setLineup(enemies: BaseShlagemon[], level: number, rarity?: number, kit = false) {
    lineup.value = enemies
    lineupDex.value = enemies.map((m) => {
      const mon = createDexShlagemon(m, false, level, wildLevel.highestWildLevel)
      if (rarity) {
        mon.rarity = rarity
        mon.rarityFollowsLevel = false
        applyStats(mon)
        applyCurrentStats(mon)
      }
      if (kit)
        applyEnemyKit(mon, rollEnemyKit(level, false))
      return mon
    })
    selections.value = Array.from({ length: enemies.length }).fill(null) as (string | null)[]
  }

  function setArena(arena: Arena, tier: 0 | 1 | 2 | 3 | 4 = 0) {
    arenaData.value = arena
    challenge.value = tier
    const data = typeof arena.lineup === 'function'
      ? arena.lineup()
      : arena.lineup
    if (tier === 0) {
      setLineup(data, arena.level)
      return
    }
    const profile = challengeProfile(arena.level, tier)
    setLineup(data, profile.level, profile.rarity, profile.kit)
  }

  /**
   * Ouvre l'arène : normale, ou Défi si elle est terminée. Le Défi proposé est le
   * premier non réussi, et toujours le 200/200 une fois l'anomalie ouverte.
   */
  function open(arena: Arena, zoneId: string) {
    const progress = useZoneProgressStore()
    // Le badge compte aussi : une arène déjà gagnée ne se rejoue qu'en Défi.
    const done = progress.isArenaCompleted(zoneId) || usePlayerStore().hasBadge(arena.id)
    if (!done)
      setArena(arena)
    else if (useAnomalyStore().active)
      setArena(arena, 4)
    else
      setArena(arena, progress.nextChallenge(zoneId) as 1 | 2 | 3)
  }

  function selectPlayer(index: number, id: string | null) {
    if (id) {
      // Déjà placé ailleurs : les deux rangs échangent leurs places.
      const other = selections.value.findIndex((s, i) => s === id && i !== index)
      if (other !== -1)
        selections.value[other] = selections.value[index] ?? null
    }
    selections.value[index] = id
  }

  /** Échange deux rangs (un rang vide compte : le Shlagémon s'y déplace). */
  function swapPlayers(a: number, b: number) {
    const next = [...selections.value]
    if (a === b || a < 0 || b < 0 || a >= next.length || b >= next.length)
      return
    const held = next[a]
    next[a] = next[b]
    next[b] = held
    selections.value = next
  }

  function start(player: DexShlagemon[], enemy: DexShlagemon[]) {
    // Un rejeu enchaîne sans fin d'arène : on garde le principal d'origine.
    if (!mainBeforeArena.value)
      mainBeforeArena.value = useShlagedexStore().activeShlagemon?.id ?? null
    team.value = player
    enemyTeam.value = enemy
    currentIndex.value = 0
    result.value = 'none'
    badgeEarned.value = false
    duelResults.value = []
    inBattle.value = true
  }

  /** Combattant frais : copie du vrai Shlagémon tel qu'il est maintenant (espèce, niveau, stats), PV pleins. */
  function buildFighter(real: DexShlagemon): DexShlagemon {
    const clone = cloneDexShlagemon(toRaw(real))
    applyStats(clone)
    applyCurrentStats(clone)
    clone.hpCurrent = clone.hp
    return clone
  }

  /**
   * Relit le vrai Shlagémon du rang donné juste avant son duel : s'il a évolué
   * (multi-XP, XP des duels précédents), c'est sa nouvelle forme qui combat.
   * Si le vrai Shlagémon a disparu, on garde la copie existante.
   */
  function refreshFighter(index: number) {
    const current = team.value[index]
    if (!current)
      return
    const real = useShlagedexStore().shlagemons.find(m => m.id === current.id)
    if (real)
      team.value[index] = buildFighter(real)
  }

  /**
   * Une évolution a fusionné `oldId` dans un doublon `newId` : la sélection et
   * l'équipe suivent le Shlagémon restant (sauf s'il est déjà dans l'équipe).
   */
  function remapMon(oldId: string, newId: string) {
    if (mainBeforeArena.value === oldId)
      mainBeforeArena.value = newId
    if (selections.value.includes(newId) || team.value.some(m => m.id === newId))
      return
    selections.value = selections.value.map(id => id === oldId
      ? newId
      : id)
    team.value = team.value.map(m => m.id === oldId
      ? { ...m, id: newId }
      : m)
  }

  function recordDuel(win: boolean) {
    duelResults.value.push(win ? 'win' : 'lose')
  }

  function finish(win: boolean) {
    result.value = win ? 'win' : 'lose'
    if (win)
      badgeEarned.value = true
    inBattle.value = false
    restoreMain()
  }

  /** Retour à la préparation après un échec : l'équipe choisie est conservée. */
  function rematch() {
    team.value = []
    enemyTeam.value = []
    currentIndex.value = 0
    result.value = 'none'
    badgeEarned.value = false
    inBattle.value = false
    duelResults.value = []
  }

  function reset() {
    restoreMain()
    team.value = []
    enemyTeam.value = []
    lineup.value = []
    lineupDex.value = []
    arenaData.value = null
    challenge.value = 0
    selections.value = []
    currentIndex.value = 0
    result.value = 'none'
    badgeEarned.value = false
    inBattle.value = false
    duelResults.value = []
  }

  return {
    occupier,
    keeper,
    team,
    enemyTeam,
    lineup,
    lineupDex,
    arenaData,
    challenge,
    selections,
    currentIndex,
    result,
    badgeEarned,
    inBattle,
    duelResults,
    speed,
    mainBeforeArena,
    restoreMain,
    buildFighter,
    refreshFighter,
    remapMon,
    recordDuel,
    rematch,
    setArena,
    open,
    setLineup,
    selectPlayer,
    swapPlayers,
    start,
    finish,
    reset,
  }
}, {
  persist: {
    pick: ['mainBeforeArena'],
    // Après un rechargement, aucun combat d'arène n'est en cours : on rend le principal.
    afterHydrate(ctx) {
      (ctx.store as ReturnType<typeof useArenaStore>).restoreMain()
    },
  },
})
