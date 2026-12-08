import { defineStore } from 'pinia'

export type UpdateCheckStatus = 'idle' | 'checking' | 'upToDate' | 'available' | 'offline' | 'error'

export const usePwaUpdateStore = defineStore('pwaUpdate', () => {
  const needRefresh = ref(false)
  const checkStatus = ref<UpdateCheckStatus>('idle')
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
  }

  function showUpdate() {
    needRefresh.value = true
    checkStatus.value = 'available'
  }

  async function reload() {
    if (updateFn)
      await updateFn(true)
  }

  /** Attend que le nouveau service worker soit installé (ou qu'il échoue). */
  function waitForInstall(worker: ServiceWorker, timeoutMs = 30000) {
    return new Promise<boolean>((resolve) => {
      let timer: ReturnType<typeof setTimeout> | undefined
      function done(ok: boolean) {
        clearTimeout(timer)
        worker.removeEventListener('statechange', onChange)
        resolve(ok)
      }
      function onChange() {
        if (worker.state === 'installed' || worker.state === 'activated')
          done(true)
        else if (worker.state === 'redundant')
          done(false)
      }
      timer = setTimeout(done, timeoutMs, false)
      worker.addEventListener('statechange', onChange)
      onChange()
    })
  }

  /** Cherche une nouvelle version (le service worker est comparé octet par octet au serveur). */
  async function checkForUpdate() {
    if (checkStatus.value === 'checking')
      return
    if (needRefresh.value) {
      checkStatus.value = 'available'
      return
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      checkStatus.value = 'offline'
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
        await waitForInstall(registration.installing)
      if (needRefresh.value || registration.waiting)
        showUpdate()
      else
        checkStatus.value = 'upToDate'
    }
    catch {
      checkStatus.value = typeof navigator !== 'undefined' && navigator.onLine === false
        ? 'offline'
        : 'error'
    }
  }

  return {
    needRefresh,
    checkStatus,
    supported,
    registerUpdate,
    registerRegistration,
    showUpdate,
    reload,
    checkForUpdate,
  }
})
