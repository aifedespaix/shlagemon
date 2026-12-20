/** Étapes de l'animation d'ouverture d'une boîte. */
export type LootOpenPhase = 'closed' | 'opening' | 'reveal' | 'done'

/** Ce qu'un appui (boîte, bouton « Ouvrir », scène) doit déclencher. */
export type LootOpenAction = 'start' | 'skip' | 'none'

/**
 * Décide ce que fait un appui, quel que soit l'élément touché : sur la boîte
 * fermée il lance l'animation, pendant l'animation il l'écourte pour afficher
 * directement le résultat, une fois fini (ou boîte absente) il ne fait rien.
 * Une boîte déjà lancée (`started`) ne peut jamais être relancée, ce qui
 * évite une seconde ouverture, donc un second débit, sur un double appui.
 */
export function lootOpenAction(phase: LootOpenPhase, started: boolean, missing = false): LootOpenAction {
  if (phase === 'closed') {
    return started || missing
      ? 'none'
      : 'start'
  }
  if (phase === 'opening' || phase === 'reveal')
    return 'skip'
  return 'none'
}
