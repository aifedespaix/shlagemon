/**
 * Demande à toutes les fenêtres `<dialog>` ouvertes de se fermer, de la plus
 * haute à la plus basse, comme le ferait `Échap` (fermeture animée d'`UiModal`).
 */
export function closeOpenDialogs(): void {
  if (typeof document === 'undefined')
    return
  const all = [
    ...document.querySelectorAll<HTMLDialogElement>('dialog[open]:not(.closing)'),
  ]
  for (const dialog of all.reverse()) {
    const cancel = new Event('cancel', { cancelable: true })
    dialog.dispatchEvent(cancel)
    if (!cancel.defaultPrevented)
      dialog.close()
  }
}
