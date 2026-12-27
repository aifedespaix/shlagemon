import type { UserModule } from '~/types'
import type { OtaNative } from '~/utils/ota'
import { isNativeApp } from '~/utils/nativeApp'
import { fetchOtaUpdate, wasJustUpdated } from '~/utils/ota'

const BUILD_KEY = 'shlagemon:build'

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
      const { apk } = await Ota.info()
      store.justUpdated = wasJustUpdated(localStorage.getItem(BUILD_KEY), __BUILD_TIME__, apk)
      localStorage.setItem(BUILD_KEY, __BUILD_TIME__)
      // Juste après le signal « l'appli a démarré » : la mise à jour arrive sans attendre.
      store.startAutoCheck(5000)
    })
    .catch(() => {})
}
