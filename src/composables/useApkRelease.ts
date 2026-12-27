import type { ApkRelease } from '~/utils/apkRelease'
import { fetchLatestApk } from '~/utils/apkRelease'

export type ApkCheckStatus = 'idle' | 'checking' | 'done' | 'error'

// Partagé entre l'accueil et les paramètres : une seule requête par session.
const release = shallowRef<ApkRelease | null>(null)
const status = ref<ApkCheckStatus>('idle')
/** Le site a besoin d'une APK plus récente que celle installée (voir `modules/ota.ts`). */
const apkRequired = ref(false)

/** Dernière APK publiée, et si l'appli a besoin de l'installer. */
export function useApkRelease() {
  async function check(force = false) {
    if (status.value === 'checking' || (!force && status.value === 'done'))
      return
    status.value = 'checking'
    try {
      release.value = await fetchLatestApk()
      status.value = 'done'
    }
    catch {
      status.value = 'error'
    }
  }

  const updateAvailable = computed(() => apkRequired.value && !!release.value)

  // Le reste se met à jour tout seul : l'APK n'est cherchée que si elle est devenue nécessaire.
  watch(apkRequired, required => required && void check(true), { immediate: true })

  return {
    release,
    status,
    apkRequired,
    updateAvailable,
    check,
  }
}
