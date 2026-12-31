const RETRY_KEY = 'shlagemon:chunk-recovery'
/** Délai avant une nouvelle tentative : évite de recharger en boucle si le fichier manque vraiment. */
const RETRY_DELAY_MS = 5 * 60 * 1000

/**
 * Un morceau du jeu n'a pas pu être chargé (mise en ligne en cours, mauvaise copie en cache) :
 * on jette le service worker et ses caches de fichiers, puis on recharge. La sauvegarde
 * (`localStorage`) n'est pas touchée. Hors ligne, on ne fait rien pour garder le cache.
 */
export async function recoverFromChunkError() {
  if (!navigator.onLine)
    return
  const last = Number(sessionStorage.getItem(RETRY_KEY) ?? 0)
  if (Date.now() - last < RETRY_DELAY_MS)
    return
  sessionStorage.setItem(RETRY_KEY, String(Date.now()))
  try {
    const registration = await navigator.serviceWorker?.getRegistration()
    await registration?.unregister()
    const names = await globalThis.caches?.keys() ?? []
    await Promise.all(names
      .filter(name => name.startsWith('workbox-precache') || name === 'static-assets')
      .map(name => caches.delete(name)))
  }
  finally {
    location.reload()
  }
}
