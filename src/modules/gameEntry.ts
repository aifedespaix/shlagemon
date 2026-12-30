import type { UserModule } from '~/types'
import { START_LOCATION } from 'vue-router'
import { consumeDirectGameEntry, homeRouteFor } from '~/utils/gameEntry'

/**
 * Au lancement, on passe toujours par le menu d'accueil : une adresse ou un
 * favori qui pointe sur le jeu y est renvoyé, et la partie ne se charge qu'en
 * touchant « Jouer ».
 */
export const install: UserModule = ({ isClient, router }) => {
  if (!isClient)
    return

  // Dès maintenant, avant que les modules suivants ne réveillent les stores : au
  // lancement, aucune page n'est encore « le jeu ».
  const app = useAppStore()
  app.outOfGame = true
  router.afterEach((to) => {
    app.outOfGame = !homeRouteFor(to.name)
  })

  router.beforeEach((to, from) => {
    if (from !== START_LOCATION)
      return true
    const home = homeRouteFor(to.name)
    const direct = consumeDirectGameEntry()
    if (!home || direct)
      return true
    // La page de jeu prérendue ne doit pas servir de base à l'accueil : on repart de zéro.
    document.getElementById('app')?.replaceChildren()
    return { name: home, replace: true }
  })
}
