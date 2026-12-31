/**
 * Appelé seulement quand aucun fichier de `dist` ne répond à l'adresse demandée.
 *
 * Un fichier absent doit donner une vraie 404 : renvoyer `index.html` à la place d'un script le
 * faisait garder un an par le navigateur (`/assets/*` est `immutable`), et le jeu ne chargeait plus.
 * Les autres adresses sont des pages du jeu, affichées par le routeur à partir de l'accueil.
 */
export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    const isFile = url.pathname.startsWith('/assets/') || /\.[a-z0-9]+$/i.test(url.pathname)
    if (isFile) {
      return new Response('Not found', {
        status: 404,
        headers: { 'cache-control': 'no-store' },
      })
    }
    return env.ASSETS.fetch(new Request(new URL('/', url), request))
  },
}
