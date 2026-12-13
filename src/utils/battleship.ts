/**
 * Logique pure de la bataille navale (aucune dépendance Vue) : placement,
 * tirs et IA. Le composable `useBattleship` n'est que de la colle réactive.
 */

/** Côté de la grille (7×7 : lisible au pouce sur mobile, parties courtes). */
export const BOARD_SIZE = 7

/** Longueurs des bateaux de chaque flotte. */
export const FLEET_LENGTHS = [4, 3, 3, 2] as const

/** Nombre de cases de la grille. */
export const CELL_COUNT = BOARD_SIZE * BOARD_SIZE

/** État d'une case vis-à-vis des tirs reçus. */
export type ShotState = 'none' | 'miss' | 'hit'

/** Issue d'un tir. */
export type ShotResult = 'miss' | 'hit' | 'sunk'

/** Un bateau posé sur une grille (`row`/`col` = case de proue). */
export interface PlacedShip {
  id: number
  length: number
  row: number
  col: number
  vertical: boolean
}

/** Source d'aléa injectable (tests). */
export type Rng = () => number

/** Indice d'une case. */
export function cellIndex(row: number, col: number): number {
  return row * BOARD_SIZE + col
}

/** Ligne et colonne d'un indice. */
export function cellPos(idx: number): { row: number, col: number } {
  return {
    row: Math.floor(idx / BOARD_SIZE),
    col: idx % BOARD_SIZE,
  }
}

/** Nom lisible d'une case : « C4 » (colonne en lettre, ligne en chiffre). */
export function cellName(idx: number): string {
  const { row, col } = cellPos(idx)
  return `${String.fromCharCode(65 + col)}${row + 1}`
}

/** Cases occupées par un bateau. */
export function shipCells(ship: Pick<PlacedShip, 'length' | 'row' | 'col' | 'vertical'>): number[] {
  return Array.from({ length: ship.length }, (_, i) =>
    ship.vertical
      ? cellIndex(ship.row + i, ship.col)
      : cellIndex(ship.row, ship.col + i))
}

/** Vrai si toutes les cases du bateau tiennent dans la grille. */
export function fitsInBoard(ship: Pick<PlacedShip, 'length' | 'row' | 'col' | 'vertical'>): boolean {
  if (ship.row < 0 || ship.col < 0)
    return false
  return ship.vertical
    ? ship.row + ship.length <= BOARD_SIZE && ship.col < BOARD_SIZE
    : ship.col + ship.length <= BOARD_SIZE && ship.row < BOARD_SIZE
}

/** Vrai si le bateau tient dans la grille sans chevaucher les autres (`ignoreId` exclu). */
export function canPlace(
  ships: readonly PlacedShip[],
  ship: Pick<PlacedShip, 'length' | 'row' | 'col' | 'vertical'>,
  ignoreId?: number,
): boolean {
  if (!fitsInBoard(ship))
    return false
  const taken = new Set(ships.filter(s => s.id !== ignoreId).flatMap(shipCells))
  return shipCells(ship).every(c => !taken.has(c))
}

/**
 * Ramène une case visée à la proue d'un bateau qui tient dans la grille
 * (le bateau est décalé plutôt que refusé quand on vise près du bord).
 * `grab` = segment du bateau tenu par le doigt (0 = proue).
 */
export function anchorFor(
  idx: number,
  length: number,
  vertical: boolean,
  grab = 0,
): { row: number, col: number } {
  const { row, col } = cellPos(idx)
  const r = vertical
    ? row - grab
    : row
  const c = vertical
    ? col
    : col - grab
  return {
    row: Math.min(Math.max(r, 0), vertical
      ? BOARD_SIZE - length
      : BOARD_SIZE - 1),
    col: Math.min(Math.max(c, 0), vertical
      ? BOARD_SIZE - 1
      : BOARD_SIZE - length),
  }
}

/** Pose aléatoirement des bateaux de longueurs données, sans chevauchement. */
export function randomFleet(
  lengths: readonly number[] = FLEET_LENGTHS,
  rng: Rng = Math.random,
): PlacedShip[] {
  const ships: PlacedShip[] = []
  lengths.forEach((length, id) => {
    for (;;) {
      const vertical = rng() < 0.5
      const maxRow = vertical
        ? BOARD_SIZE - length
        : BOARD_SIZE - 1
      const maxCol = vertical
        ? BOARD_SIZE - 1
        : BOARD_SIZE - length
      const ship: PlacedShip = {
        id,
        length,
        vertical,
        row: Math.floor(rng() * (maxRow + 1)),
        col: Math.floor(rng() * (maxCol + 1)),
      }
      if (canPlace(ships, ship)) {
        ships.push(ship)
        return
      }
    }
  })
  return ships
}

/** Cases d'un bateau déjà touchées. */
export function shipHits(ship: PlacedShip, shots: readonly ShotState[]): number {
  return shipCells(ship).filter(c => shots[c] === 'hit').length
}

/** Vrai si le bateau est coulé. */
export function isSunk(ship: PlacedShip, shots: readonly ShotState[]): boolean {
  return shipHits(ship, shots) === ship.length
}

/** Bateau occupant une case (s'il y en a un). */
export function shipAt(ships: readonly PlacedShip[], idx: number): PlacedShip | undefined {
  return ships.find(s => shipCells(s).includes(idx))
}

/** Résultat d'un tir sur la case `idx` (sans modifier `shots`). */
export function resolveShot(
  ships: readonly PlacedShip[],
  shots: readonly ShotState[],
  idx: number,
): { result: ShotResult, ship?: PlacedShip } {
  const ship = shipAt(ships, idx)
  if (!ship)
    return { result: 'miss' }
  const after = shots.slice()
  after[idx] = 'hit'
  return {
    result: isSunk(ship, after)
      ? 'sunk'
      : 'hit',
    ship,
  }
}

/** Vrai quand tous les bateaux sont coulés. */
export function allSunk(ships: readonly PlacedShip[], shots: readonly ShotState[]): boolean {
  return ships.every(s => isSunk(s, shots))
}

/** Une IA qui tire sur la grille du joueur. */
export interface BattleshipAI {
  /** Case à viser au prochain tour. */
  nextMove: () => number
  /** Mémorise le résultat d'un tir ; `sunkCells` = cases du bateau coulé. */
  record: (idx: number, result: ShotResult | boolean, sunkCells?: readonly number[]) => void
}

/**
 * IA à densité de probabilité : elle compte, pour chaque case, les positions
 * possibles des bateaux restants compatibles avec ce qu'elle sait, et vise la
 * plus probable. Les positions qui recouvrent une touche non coulée pèsent
 * très lourd : elle achève donc un bateau en suivant son axe.
 * `slip` = chance de tirer au hasard quand rien n'est en cours (l'IA reste
 * battable : les chercheurs de bateaux parfaits sont pénibles à jouer).
 */
export function createBattleshipAI(
  rng: Rng = Math.random,
  lengths: readonly number[] = FLEET_LENGTHS,
  slip = 0.2,
): BattleshipAI {
  const shots: ShotState[] = Array.from({ length: CELL_COUNT }, () => 'none' as ShotState)
  const sunkCells = new Set<number>()
  const remaining = [...lengths]

  const unresolvedHits = () => shots
    .map((s, i) => (s === 'hit' && !sunkCells.has(i)
      ? i
      : -1))
    .filter(i => i >= 0)

  return {
    nextMove() {
      const open = shots.map((s, i) => (s === 'none'
        ? i
        : -1)).filter(i => i >= 0)
      const hits = unresolvedHits()
      if (!hits.length && rng() < slip)
        return open[Math.floor(rng() * open.length)]
      const score = Array.from({ length: CELL_COUNT }).fill(0) as number[]
      for (const length of remaining) {
        for (const vertical of [false, true]) {
          for (let row = 0; row < BOARD_SIZE; row++) {
            for (let col = 0; col < BOARD_SIZE; col++) {
              const cells = shipCells({ length, row, col, vertical })
              if (!fitsInBoard({ length, row, col, vertical }))
                continue
              if (cells.some(c => shots[c] === 'miss' || sunkCells.has(c)))
                continue
              const covered = cells.filter(c => shots[c] === 'hit').length
              const weight = covered
                ? 40 ** covered
                : 1
              for (const c of cells) {
                if (shots[c] === 'none')
                  score[c] += weight
              }
            }
          }
        }
      }
      const best = Math.max(...open.map(i => score[i]))
      const top = open.filter(i => score[i] === best)
      return top[Math.floor(rng() * top.length)]
    },
    record(idx, result, cells) {
      const res: ShotResult = typeof result === 'boolean'
        ? (result ? 'hit' : 'miss')
        : result
      shots[idx] = res === 'miss'
        ? 'miss'
        : 'hit'
      if (res === 'sunk') {
        const list = cells ?? [idx]
        list.forEach(c => sunkCells.add(c))
        const at = remaining.indexOf(list.length)
        if (at >= 0)
          remaining.splice(at, 1)
      }
    },
  }
}
