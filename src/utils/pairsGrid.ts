export interface PairsGrid {
  cols: number
  rows: number
  /** Côté d'une carte en pixels (gouttière comprise). */
  cell: number
}

/**
 * Choisit la grille (colonnes × lignes) qui donne les plus grandes cartes carrées
 * dans la zone disponible (plafonnées à `maxCell`, la grille la plus carrée l'emporte à taille égale), pour que le jeu tienne toujours dans l'écran sans défilement.
 */
export function bestPairsGrid(width: number, height: number, count: number, maxCell = 112): PairsGrid {
  let best: PairsGrid = {
    cols: Math.ceil(Math.sqrt(count)),
    rows: Math.ceil(Math.sqrt(count)),
    cell: 0,
  }
  if (width <= 0 || height <= 0)
    return best
  for (let cols = 2; cols <= count; cols++) {
    if (count % cols !== 0)
      continue
    const rows = count / cols
    const cell = Math.min(maxCell, Math.floor(Math.min(width / cols, height / rows)))
    if (cell > best.cell || (cell === best.cell && Math.abs(cols - rows) < Math.abs(best.cols - best.rows)))
      best = { cols, rows, cell }
  }
  return best
}
