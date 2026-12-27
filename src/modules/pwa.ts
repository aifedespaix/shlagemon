import type { UserModule } from '~/types'
import { isNativeApp } from '~/utils/nativeApp'

// https://github.com/antfu/vite-plugin-pwa#automatic-reload-when-new-content-available
export const install: UserModule = ({ isClient, router }) => {
  // Dans l'appli, les fichiers sont sur le téléphone : voir `modules/ota.ts`.
  if (!isClient || isNativeApp)
    return

  router.isReady()
    .then(async () => {
      const { registerSW } = await import('virtual:pwa-register')
      const store = usePwaUpdateStore()
      const updateSW = registerSW({
        immediate: true,
        onRegisteredSW(_url, registration) {
          store.registerRegistration(registration ?? null)
        },
        onNeedRefresh() {
          store.showUpdate()
        },
      })
      store.registerUpdate(updateSW)
      store.startAutoCheck()
    })
    .catch(() => {})
}
