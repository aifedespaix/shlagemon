import type { PlacedShip, ShotResult, ShotState } from '~/utils/battleship'
import { useTimeoutFn } from '@vueuse/core'
import { useAudioStore } from '~/stores/audio'
import {
  allSunk,
  anchorFor,
  canPlace,
  CELL_COUNT,
  cellIndex,
  createBattleshipAI,
  FLEET_LENGTHS,
  randomFleet,
  resolveShot,
  shipCells,
} from '~/utils/battleship'
import { HAPTIC, vibrate } from '~/utils/haptics'

export { BOARD_SIZE, createBattleshipAI } from '~/utils/battleship'

/** Phase de la partie. */
export type BattleshipPhase = 'placing' | 'battle' | 'over'

/** Un tir du journal. */
export interface BattleshipLog {
  /** Numéro croissant (clé de liste). */
  id: number
  side: 'player' | 'ai'
  idx: number
  result: ShotResult
  /** Longueur du bateau touché ou coulé. */
  length?: number
}

/** Délai de « réflexion » de l'adversaire avant son tir. */
const AI_DELAY_MS = 750
/** Délai entre la dernière animation et la fin de partie. */
const END_DELAY_MS = 1500

const emptyShots = (): ShotState[] => Array.from({ length: CELL_COUNT }, () => 'none' as ShotState)

/**
 * État complet d'une partie de bataille navale : placement de la flotte du
 * joueur, puis tirs alternés contre une IA, jusqu'à ce qu'une flotte coule.
 * `onEnd(true)` = victoire du joueur.
 */
export function useBattleship(onEnd: (win: boolean) => void) {
  const audio = useAudioStore()
  const lengths = FLEET_LENGTHS

  const phase = ref<BattleshipPhase>('placing')
  const turn = ref<'player' | 'ai'>('player')
  /** Flotte du joueur : seuls les bateaux déjà posés y figurent. */
  const playerShips = ref<PlacedShip[]>([])
  const enemyShips = ref<PlacedShip[]>([])
  /** Tirs reçus par le joueur (donnés par l'IA). */
  const playerShots = ref<ShotState[]>(emptyShots())
  /** Tirs reçus par l'ennemi (donnés par le joueur). */
  const enemyShots = ref<ShotState[]>(emptyShots())
  const orientation = ref<Record<number, boolean>>({})
  const selectedId = ref<number | null>(0)
  const log = ref<BattleshipLog[]>([])
  const lastShot = ref<{ side: 'player' | 'ai', idx: number } | null>(null)
  const won = ref<boolean | null>(null)
  let logId = 0
  let ai = createBattleshipAI()

  /** Identifiants des bateaux pas encore posés. */
  const unplacedIds = computed(() => lengths
    .map((_, id) => id)
    .filter(id => !playerShips.value.some(s => s.id === id)))
  const ready = computed(() => unplacedIds.value.length === 0)
  const shotsFired = computed(() => enemyShots.value.filter(s => s !== 'none').length)
  const shotsHit = computed(() => enemyShots.value.filter(s => s === 'hit').length)

  function isVertical(id: number) {
    return orientation.value[id] ?? false
  }

  function nextUnplaced(after?: number) {
    const ids = unplacedIds.value.filter(id => id !== after)
    selectedId.value = ids[0] ?? null
  }

  function sfxPlace() {
    audio.playSfx('mini-game-connectfour-player')
    vibrate(HAPTIC.tick)
  }

  /** Pose (ou déplace) un bateau visant la case `idx` ; faux si impossible. */
  function placeAt(id: number, idx: number, vertical = isVertical(id), grab = 0): boolean {
    if (phase.value !== 'placing')
      return false
    const length = lengths[id]
    const { row, col } = anchorFor(idx, length, vertical, grab)
    const ship: PlacedShip = { id, length, row, col, vertical }
    if (!canPlace(playerShips.value, ship, id))
      return false
    playerShips.value = [
      ...playerShips.value.filter(s => s.id !== id),
      ship,
    ]
    orientation.value[id] = vertical
    sfxPlace()
    nextUnplaced(id)
    return true
  }

  /** Retourne un bateau (posé ou en attente) ; faux s'il ne tourne pas. */
  function rotate(id: number): boolean {
    if (phase.value !== 'placing')
      return false
    const ship = playerShips.value.find(s => s.id === id)
    if (!ship) {
      orientation.value[id] = !isVertical(id)
      audio.playSfx('mini-game-connectfour-player')
      return true
    }
    const vertical = !ship.vertical
    const { row, col } = anchorFor(cellIndex(ship.row, ship.col), ship.length, vertical)
    const turned: PlacedShip = { ...ship, vertical, row, col }
    if (!canPlace(playerShips.value, turned, id))
      return false
    playerShips.value = playerShips.value.map(s => (s.id === id
      ? turned
      : s))
    orientation.value[id] = vertical
    sfxPlace()
    return true
  }

  /** Remet un bateau posé dans le dock. */
  function unplace(id: number) {
    if (phase.value !== 'placing')
      return
    playerShips.value = playerShips.value.filter(s => s.id !== id)
    selectedId.value = id
  }

  /** Dispose toute la flotte au hasard. */
  function randomize() {
    if (phase.value !== 'placing')
      return
    playerShips.value = randomFleet(lengths)
    playerShips.value.forEach((s) => {
      orientation.value[s.id] = s.vertical
    })
    selectedId.value = null
    sfxPlace()
  }

  /** Vide la grille de placement. */
  function clear() {
    if (phase.value !== 'placing')
      return
    playerShips.value = []
    selectedId.value = 0
  }

  /** Lance la bataille (la flotte doit être posée). */
  function start() {
    if (phase.value !== 'placing' || !ready.value)
      return
    enemyShips.value = randomFleet(lengths)
    ai = createBattleshipAI()
    playerShots.value = emptyShots()
    enemyShots.value = emptyShots()
    log.value = []
    lastShot.value = null
    turn.value = 'player'
    phase.value = 'battle'
    audio.playSfx('confirm', { category: 'village' })
  }

  /** Nouvelle partie depuis le placement (sert aux tests et au bouton rejouer). */
  function reset() {
    phase.value = 'placing'
    turn.value = 'player'
    won.value = null
    playerShips.value = []
    enemyShips.value = []
    playerShots.value = emptyShots()
    enemyShots.value = emptyShots()
    log.value = []
    lastShot.value = null
    selectedId.value = 0
  }

  function sfxFor(result: ShotResult) {
    audio.playSfx(result === 'miss'
      ? 'mini-game-battleship-rate'
      : result === 'sunk'
        ? 'mini-game-battleship-touche-coule'
        : 'mini-game-battleship-touche')
    if (result !== 'miss') {
      vibrate(result === 'sunk'
        ? HAPTIC.commit
        : HAPTIC.tick)
    }
  }

  function pushLog(entry: Omit<BattleshipLog, 'id'>) {
    log.value = [
      { id: ++logId, ...entry },
      ...log.value,
    ].slice(0, 8)
    lastShot.value = { side: entry.side, idx: entry.idx }
  }

  function finish(win: boolean) {
    phase.value = 'over'
    won.value = win
    useTimeoutFn(() => onEnd(win), END_DELAY_MS)
  }

  /** Tir du joueur sur la case `idx` de la grille ennemie. */
  function fire(idx: number) {
    if (phase.value !== 'battle' || turn.value !== 'player' || enemyShots.value[idx] !== 'none')
      return
    const { result, ship } = resolveShot(enemyShips.value, enemyShots.value, idx)
    enemyShots.value[idx] = result === 'miss'
      ? 'miss'
      : 'hit'
    sfxFor(result)
    pushLog({
      side: 'player',
      idx,
      result,
      length: ship?.length,
    })
    if (allSunk(enemyShips.value, enemyShots.value))
      return finish(true)
    turn.value = 'ai'
    useTimeoutFn(aiMove, AI_DELAY_MS)
  }

  function aiMove() {
    if (phase.value !== 'battle')
      return
    const idx = ai.nextMove()
    const { result, ship } = resolveShot(playerShips.value, playerShots.value, idx)
    playerShots.value[idx] = result === 'miss'
      ? 'miss'
      : 'hit'
    ai.record(idx, result, result === 'sunk' && ship
      ? shipCells(ship)
      : undefined)
    sfxFor(result)
    pushLog({
      side: 'ai',
      idx,
      result,
      length: ship?.length,
    })
    if (allSunk(playerShips.value, playerShots.value))
      return finish(false)
    turn.value = 'player'
  }

  return {
    lengths,
    phase,
    turn,
    won,
    playerShips,
    enemyShips,
    playerShots,
    enemyShots,
    orientation,
    selectedId,
    unplacedIds,
    ready,
    log,
    lastShot,
    shotsFired,
    shotsHit,
    isVertical,
    placeAt,
    rotate,
    unplace,
    randomize,
    clear,
    start,
    reset,
    fire,
  }
}
