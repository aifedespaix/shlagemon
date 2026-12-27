import type { UserModule } from '~/types'
import type { OtaNative } from '~/utils/ota'
import { isNativeApp } from '~/utils/nativeApp'
import { fetchOtaUpdate } from '~/utils/ota'

/** Appli Android : mises à jour du contenu, avec les mêmes écrans que celles du site. */
export const install: UserModule = ({ isClient, router }) => {
  if (!isNativeApp || !isClient)
    return

  router.isReady()
    .then(async () => {
      const { registerPlugin } = await import('@capacitor/core')
      const Ota = registerPlugin<OtaNative>('Ota')
      const store = usePwaUpdateStore()
      // Laisse le temps à un écran cassé de planter : sans ce signal, l'appli revient en arrière.
      setTimeout(() => void Ota.ready(), 4000)
      const { apkRequired } = useApkRelease()
      store.registerNative(async (onProgress) => {
        const result = await fetchOtaUpdate(Ota, Date.parse(__BUILD_TIME__), onProgress)
        apkRequired.value = result === 'apkRequired'
        return result === 'ready'
      }, () => Ota.apply())
      store.startAutoCheck()
    })
    .catch(() => {})
}
