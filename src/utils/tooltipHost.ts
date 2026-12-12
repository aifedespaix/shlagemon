import { hideAllPoppers } from 'floating-vue'

/** Identifiant du conteneur des infobulles (option `container` de floating-vue). */
export const TOOLTIP_HOST_ID = 'tooltip-host'

/**
 * Choisit où loger le conteneur des infobulles : dans la modale ouverte la plus
 * récente (dernier élément de la pile), sinon dans `fallback` (le `body`).
 *
 * Un `<dialog>` ouvert avec `showModal()` vit dans le « top layer » : aucun
 * `z-index` ne passe au-dessus. Un enfant du dialog déclaré `popover="manual"`
 * entre lui aussi dans le top layer, au-dessus de son parent, sans être rendu
 * inerte (il reste dans le sous-arbre de la modale) ni rogné par son `overflow`.
 *
 * Fonction pure pour pouvoir la tester sans navigateur.
 */
export function pickTooltipContainer<T>(stack: readonly T[], fallback: T): T {
  return stack.length
    ? stack[stack.length - 1]!
    : fallback
}

/**
 * Crée le conteneur des infobulles et le déplace automatiquement dans la modale
 * au premier plan. À appeler une fois, côté client uniquement.
 */
export function installTooltipHost(): HTMLElement | null {
  if (typeof document === 'undefined')
    return null
  const existing = document.getElementById(TOOLTIP_HOST_ID)
  if (existing)
    return existing

  const host = document.createElement('div')
  host.id = TOOLTIP_HOST_ID
  host.setAttribute('popover', 'manual')
  document.body.appendChild(host)

  const stack: HTMLDialogElement[] = []

  function raise() {
    // Un popover déplacé est masqué par le navigateur : on le ré-affiche, ce qui
    // le replace aussi au-dessus de la modale qui vient de s'ouvrir.
    if (typeof host.showPopover !== 'function')
      return
    try {
      if (host.matches(':popover-open'))
        host.hidePopover()
      host.showPopover()
    }
    catch {}
  }

  function sync() {
    const before = stack.length
    for (let i = stack.length - 1; i >= 0; i--) {
      const d = stack[i]!
      if (!d.isConnected || !d.open)
        stack.splice(i, 1)
    }
    // Une modale vient de se fermer : ses infobulles seraient orphelines.
    if (stack.length < before)
      hideAllPoppers()
    const target = pickTooltipContainer<HTMLElement>(stack, document.body)
    if (host.parentElement !== target || !host.matches(':popover-open')) {
      if (host.parentElement !== target)
        target.appendChild(host)
      raise()
    }
  }

  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'attributes' && r.target instanceof HTMLDialogElement) {
        const d = r.target
        const known = stack.includes(d)
        if (d.open && d.matches(':modal') && !known)
          stack.push(d)
      }
    }
    sync()
  })
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['open'],
    childList: true,
    subtree: true,
  })
  // Modales déjà ouvertes au moment de l'installation.
  document.querySelectorAll<HTMLDialogElement>('dialog:modal').forEach(d => stack.push(d))
  sync()
  return host
}
