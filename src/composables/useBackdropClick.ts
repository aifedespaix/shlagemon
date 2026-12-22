/**
 * Clic extérieur « franc » : l'appui ET le relâchement doivent avoir lieu sur
 * le fond. Sinon, sélectionner du texte dans un champ et relâcher hors de la
 * modale émet un `click` sur leur ancêtre commun (le fond) et la fermerait.
 *
 * À brancher sur le fond : `@pointerdown`, `@pointerup` et `@click`.
 */
export function useBackdropClick(onBackdropClick: () => void) {
  let pressedOutside = false
  let releasedOutside = false

  const isBackdrop = (event: Event) => event.target === event.currentTarget

  return {
    pointerdown(event: PointerEvent) {
      pressedOutside = isBackdrop(event)
      releasedOutside = false
    },
    pointerup(event: PointerEvent) {
      releasedOutside = isBackdrop(event)
    },
    click(event: MouseEvent) {
      if (pressedOutside && releasedOutside && isBackdrop(event))
        onBackdropClick()
      pressedOutside = false
      releasedOutside = false
    },
  }
}
