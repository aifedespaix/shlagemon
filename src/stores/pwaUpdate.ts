import { defineStore } from 'pinia'

export type UpdateCheckStatus = 'idle' | 'checking' | 'downloading' | 'upToDate' | 'available' | 'offline' | 'error'

/** Sans nouveau fichier reçu pendant ce délai, le téléchargement est considéré en échec. */
const STALL_TIMEOUT_MS = 60_000

export interface UpdateProgress {
  done: number
  total: number
}

export const usePwaUpdateStore = defineStore('pwaUpdate', () => {
  const needRefresh = ref(false)
  const checkStatus = ref<UpdateCheckStatus>('idle')
  /** Vrai au premier lancement qui suit une mise à jour, jusqu'à ce que le message soit fermé. */
  const justUpdated = ref(false)
  let updateFn: ((reloadPage?: boolean) => Promise<void>) | null = null
  let registration: ServiceWorkerRegistration | null = null

  /** Vrai quand un service worker est enregistré : la recherche manuelle est alors possible. */
  const supported = ref(false)

  function registerUpdate(swUpdate: (reloadPage?: boolean) => Promise<void>) {
    updateFn = swUpdate
  }

  function registerRegistration(reg: ServiceWorkerRegistration | null) {
    registration = reg
    supported.value = !!reg
    if (!reg || typeof navigator === 'undefined')
      return
    // Un téléchargement peut démarrer tout seul (vérification automatique) : on le suit aussi.
    const follow = () => {
      if (reg.installing && navigator.serviceWorker?.controller)
        void followInstall(reg.installing)
    }
    reg.addEventListener?.('updatefound', follow)
    follow()
  }

  function showUpdate() {
    needRefresh.value = true
    checkStatus.value = 'available'
  }

  async function reload() {
    if (updateFn)
      await updateFn(true)
  }

  /** Fichiers à télécharger pour la nouvelle version (précache du service worker). */
  const progress = ref<UpdateProgress | null>(null)
  let following: Promise<void> | null = null

  /** Liste les URL du précache d'un service worker en lisant son manifeste (clés de cache Workbox). */
  async function readManifestKeys(scriptURL: string) {
    const res = await fetch(scriptURL, { cache: 'no-store' })
    const text = await res.text()
    const keys = new Set<string>()
    for (const m of text.matchAll(/\{url:"([^"]+)",revision:(?:"([^"]+)"|null)\}/g)) {
      const url = new URL(m[1], scriptURL)
      if (m[2])
        url.searchParams.set('__WB_REVISION__', m[2])
      keys.add(url.href)
    }
    return keys
  }

  async function readCachedKeys() {
    const cached = new Set<string>()
    if (typeof caches === 'undefined')
      return cached
    for (const name of await caches.keys()) {
      if (!name.startsWith('workbox-precache'))
        continue
      for (const req of await (await caches.open(name)).keys())
        cached.add(req.url)
    }
    return cached
  }

  /**
   * Suit l'installation d'un nouveau service worker. Workbox télécharge les fichiers un à un dans
   * le cache de précache : on compte ceux qui sont déjà arrivés pour une vraie progression (x/N).
   * Le poids des fichiers n'est pas connu à l'avance, donc la progression est en nombre de fichiers.
   * @returns vrai si l'installation a abouti.
   */
  async function trackInstall(worker: ServiceWorker) {
    let todo: string[] = []
    try {
      const [manifest, already] = await Promise.all([
        readManifestKeys(worker.scriptURL),
        readCachedKeys(),
      ])
      todo = [...manifest].filter(k => !already.has(k))
    }
    catch {
      todo = []
    }
    progress.value = todo.length
      ? { done: 0, total: todo.length }
      : null
    let lastDone = 0
    let lastChange = Date.now()
    while (true) {
      if (worker.state === 'installed' || worker.state === 'activating' || worker.state === 'activated')
        return true
      if (worker.state === 'redundant')
        return false
      if (Date.now() - lastChange > STALL_TIMEOUT_MS)
        return false
      if (todo.length) {
        try {
          const cached = await readCachedKeys()
          const done = todo.reduce((n, k) => n + (cached.has(k)
            ? 1
            : 0), 0)
          if (done !== lastDone) {
            lastDone = done
            lastChange = Date.now()
          }
          progress.value = { done, total: todo.length }
        }
        catch {}
      }
      await new Promise(r => setTimeout(r, 250))
    }
  }

  /** Télécharge la mise à jour (état « downloading ») puis fixe l'état final. */
  function followInstall(worker: ServiceWorker) {
    if (following)
      return following
    checkStatus.value = 'downloading'
    following = trackInstall(worker)
      .then((ok) => {
        if (ok && (needRefresh.value || registration?.waiting)) {
          showUpdate()
        }
        else {
          checkStatus.value = ok
            ? 'upToDate'
            : (isOffline()
                ? 'offline'
                : 'error')
        }
      })
      .catch(() => {
        checkStatus.value = 'error'
      })
      .finally(() => {
        progress.value = null
        following = null
      })
    return following
  }

  function isOffline() {
    return typeof navigator !== 'undefined' && navigator.onLine === false
  }

  /** Appli Android : la recherche passe par le module natif au lieu du service worker. */
  let nativeCheck: ((onProgress: (p: UpdateProgress) => void) => Promise<boolean>) | null = null

  function registerNative(check: NonNullable<typeof nativeCheck>, apply: () => Promise<void>) {
    nativeCheck = check
    updateFn = apply
    supported.value = true
  }

  async function checkNative() {
    if (!nativeCheck)
      return
    checkStatus.value = 'checking'
    try {
      const ready = await nativeCheck((p) => {
        checkStatus.value = 'downloading'
        progress.value = p
      })
      if (ready)
        showUpdate()
      else
        checkStatus.value = 'upToDate'
    }
    catch {
      checkStatus.value = isOffline()
        ? 'offline'
        : 'error'
    }
    finally {
      progress.value = null
    }
  }

  /** Cherche une nouvelle version (le service worker est comparé octet par octet au serveur). */
  async function checkForUpdate() {
    if (checkStatus.value === 'checking' || checkStatus.value === 'downloading')
      return
    if (needRefresh.value || registration?.waiting) {
      showUpdate()
      return
    }
    if (isOffline()) {
      checkStatus.value = 'offline'
      return
    }
    if (nativeCheck) {
      await checkNative()
      return
    }
    if (!registration) {
      checkStatus.value = 'error'
      return
    }
    checkStatus.value = 'checking'
    try {
      await registration.update()
      if (registration.installing)
        await followInstall(registration.installing)
      else if (needRefresh.value || registration.waiting)
        showUpdate()
      else
        checkStatus.value = 'upToDate'
    }
    catch {
      checkStatus.value = isOffline()
        ? 'offline'
        : 'error'
    }
  }

  /** Intervalle entre deux vérifications automatiques. */
  const AUTO_CHECK_INTERVAL_MS = 10 * 60_000
  /** Délai minimal entre deux vérifications, quel qu'en soit le déclencheur. */
  const AUTO_CHECK_MIN_GAP_MS = 10 * 60_000
  /** Délai avant la première vérification, pour ne pas ralentir le chargement. */
  const AUTO_CHECK_FIRST_DELAY_MS = 15_000
  /** Durée du « plus tard » avant de reproposer le redémarrage. */
  const SNOOZE_MS = 30 * 60_000

  let lastAutoCheck = 0
  let autoStarted = false

  /** Vérification silencieuse : télécharge et installe en arrière-plan, sans rien proposer avant la fin. */
  function autoCheck(force = false) {
    if (needRefresh.value || (!registration && !nativeCheck) || isOffline())
      return
    if (!force && Date.now() - lastAutoCheck < AUTO_CHECK_MIN_GAP_MS)
      return
    lastAutoCheck = Date.now()
    void checkForUpdate()
  }

  /** Lance les vérifications automatiques : au démarrage, périodiquement, au retour sur l'onglet. */
  function startAutoCheck(firstDelay = AUTO_CHECK_FIRST_DELAY_MS) {
    if (autoStarted || typeof window === 'undefined')
      return
    autoStarted = true
    setTimeout(autoCheck, firstDelay, true)
    setInterval(autoCheck, AUTO_CHECK_INTERVAL_MS, true)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible')
        autoCheck()
    })
    window.addEventListener('online', () => autoCheck())
  }

  /** Jusqu'à quand le redémarrage est reporté (« Plus tard »). */
  const snoozedUntil = ref(0)
  function snooze() {
    snoozedUntil.value = Date.now() + SNOOZE_MS
  }

  return {
    startAutoCheck,
    snoozedUntil,
    snooze,
    needRefresh,
    justUpdated,
    checkStatus,
    progress,
    supported,
    registerUpdate,
    registerRegistration,
    registerNative,
    showUpdate,
    reload,
    checkForUpdate,
  }
})
