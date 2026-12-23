/**
 * L'APK est publiée dans les « releases » GitHub par `.github/workflows/android.yml`,
 * avec une étiquette `android-vN` où N est le numéro de version.
 */
const LATEST_RELEASE_URL = 'https://api.github.com/repos/aifedespaix/shlagemon/releases/latest'
const TAG_PATTERN = /^android-v(\d+)$/

export interface ApkRelease {
  version: number
  url: string
  /** Poids du fichier en octets. */
  size: number
}

interface GithubRelease {
  tag_name?: string
  assets?: { name?: string, browser_download_url?: string, size?: number }[]
}

export function parseApkRelease(release: GithubRelease): ApkRelease | null {
  const version = Number(TAG_PATTERN.exec(release.tag_name ?? '')?.[1])
  const asset = release.assets?.find(a => a.name?.endsWith('.apk'))
  if (!version || !asset?.browser_download_url)
    return null
  return { version, url: asset.browser_download_url, size: asset.size ?? 0 }
}

/** `null` : aucune APK publiée. Lève une erreur si la vérification est impossible. */
export async function fetchLatestApk(): Promise<ApkRelease | null> {
  const res = await fetch(LATEST_RELEASE_URL, {
    headers: { Accept: 'application/vnd.github+json' },
  })
  if (res.status === 404)
    return null
  if (!res.ok)
    throw new Error(`GitHub ${res.status}`)
  return parseApkRelease(await res.json())
}
