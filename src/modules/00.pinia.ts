import type { UserModule } from '~/types'
import { createPinia } from 'pinia'

import { createPersistedState } from 'pinia-plugin-persistedstate'
import { createDebouncedStorage } from '~/utils/debouncedStorage'

// Setup Pinia
// https://pinia.vuejs.org/
export const install: UserModule = ({ isClient, initialState, app }) => {
  const pinia = createPinia()
  if (isClient) {
    // Les écritures sont regroupées (1 s) pour ne pas re-sérialiser tout le
    // Shlagédex à chaque tick de combat, puis forcées quand la page se ferme
    // ou passe en arrière-plan pour ne jamais perdre de progression.
    const storage = createDebouncedStorage(window.localStorage)
    pinia.use(createPersistedState({ storage }))
    window.addEventListener('pagehide', storage.flush)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden')
        storage.flush()
    })
  }
  app.use(pinia)
  // Refer to
  // https://github.com/antfu/vite-ssg/blob/main/README.md#state-serialization
  // for other serialization strategies.
  if (isClient)
    pinia.state.value = (initialState.pinia) || {}

  else
    initialState.pinia = pinia.state.value
}
