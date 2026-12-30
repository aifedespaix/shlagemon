/** Autorise le prochain chargement de la page de jeu sans repasser par l'accueil. */
const DIRECT_ENTRY_KEY = 'shlagemon:direct-entry'

/** À appeler juste avant un rechargement voulu vers le jeu (nouvelle partie). */
export function allowDirectGameEntry(): void {
  window.sessionStorage.setItem(DIRECT_ENTRY_KEY, '1')
}

/** Lit l'autorisation et la retire : elle ne vaut qu'une fois. */
export function consumeDirectGameEntry(): boolean {
  const allowed = window.sessionStorage.getItem(DIRECT_ENTRY_KEY) === '1'
  window.sessionStorage.removeItem(DIRECT_ENTRY_KEY)
  return allowed
}

/** Nom de la route d'accueil à afficher à la place de `name`, si c'est la page de jeu. */
export function homeRouteFor(name: unknown): string | null {
  return typeof name === 'string' && name.endsWith('-play')
    ? name.replace(/-play$/, '-home')
    : null
}
