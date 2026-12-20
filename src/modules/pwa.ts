import type { UserModule } from '~/types'

// https://github.com/antfu/vite-plugin-pwa#automatic-reload-when-new-content-available
export const install: UserModule = ({ isClient, router }) => {
  if (!isClient)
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
