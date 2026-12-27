/**
 * Vrai dans l'appli Android. Détecté à l'exécution : l'appli reçoit ses mises à jour depuis le
 * build du site, le code est donc le même des deux côtés.
 */
export const isNativeApp: boolean = !!(globalThis as { Capacitor?: { isNativePlatform?: () => boolean } })
  .Capacitor
  ?.isNativePlatform?.()
