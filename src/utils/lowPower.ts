/**
 * Téléphone ou tablette (pointeur grossier) : processeur, puce graphique et fil
 * audio y sont bien plus serrés, le labo y allège son rendu et ses sons.
 */
export function isLowPowerDevice(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches
}
