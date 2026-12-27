import type { UserModule } from '~/types'
import { isNativeApp } from '~/utils/nativeApp'

/**
 * Appli Android : le bouton (ou geste) retour ferme la fenêtre ouverte, remonte
 * l'historique comme dans le navigateur, et quitte l'appli depuis le menu principal.
 */
export const install: UserModule = ({ isClient, router }) => {
  if (!isNativeApp || !isClient)
    return

  void import('@capacitor/app').then(({ App }) => {
    void App.addListener('backButton', ({ canGoBack }) => {
      const dialogs = document.querySelectorAll<HTMLDialogElement>('dialog[open]:not(.closing)')
      const onMenu = /^\/(?:fr|en)?\/?$/.test(router.currentRoute.value.path)
      if (onMenu && dialogs.length) {
        const top = dialogs[dialogs.length - 1]
        const cancel = new Event('cancel', { cancelable: true })
        top.dispatchEvent(cancel)
        if (!cancel.defaultPrevented)
          top.close()
      }
      else if (onMenu || !canGoBack) {
        void App.exitApp()
      }
      else {
        window.history.back()
      }
    })
  })
}
