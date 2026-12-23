import type { ApkRelease } from '~/utils/apkRelease'
import { fetchLatestApk } from '~/utils/apkRelease'

export type ApkCheckStatus = 'idle' | 'checking' | 'done' | 'error'

// Partagé entre l'accueil et les paramètres : une seule requête par session.
const release = shallowRef<ApkRelease | null>(null)
const status = ref<ApkCheckStatus>('idle')

/** Dernière APK publiée, et si elle est plus récente que celle installée. */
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

  const updateAvailable = computed(() => __NATIVE_APP__ && !!release.value && release.value.version > __APK_VERSION__)

  return {
    release,
    status,
    updateAvailable,
    check,
  }
}
