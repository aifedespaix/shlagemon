/**
 * Un ultra shiny prend le dessus sur le shiny : posséder la forme ultra compte
 * aussi comme posséder le shiny (stats, complétions, succès, filtres).
 * `ultraUnlocked` reste vrai même si le joueur a désactivé l'affichage ultra.
 */
export function hasShiny(mon: { isShiny?: boolean, isUltra?: boolean, ultraUnlocked?: boolean } | null | undefined): boolean {
  return !!mon && (mon.isShiny === true || mon.isUltra === true || mon.ultraUnlocked === true)
}
