/**
 * Mise à jour du contenu de l'appli Android sans nouvelle APK : on compare la version du site à la
 * nôtre, puis le module natif télécharge les seuls fichiers qui ont changé.
 */
import type { PluginListenerHandle } from '@capacitor/core'

const ORIGIN = 'https://shlagemon.aifedespaix.com'

export interface OtaNative {
  info: () => Promise<{ apk: number, next?: string }>
  download: (options: { version: string, files: [string, string, string][] }) => Promise<{ ready: boolean }>
  apply: () => Promise<void>
  ready: () => Promise<void>
  addListener: (event: 'progress', listener: (progress: { done: number, total: number }) => void) => Promise<PluginListenerHandle>
}

export interface OtaVersion {
  /** Date du build, en millisecondes. */
  build: number
  /** Plus petit numéro d'APK capable de le faire tourner. */
  minApk: number
}

/** Première APK à se mettre à jour toute seule : elle n'enregistrait pas encore son build. */
const FIRST_OTA_APK = 5

/** Faut-il annoncer qu'une mise à jour vient d'être installée ? */
export function wasJustUpdated(previousBuild: string | null, currentBuild: string, apk: number): boolean {
  return previousBuild
    ? previousBuild !== currentBuild
    : apk === FIRST_OTA_APK
}

export type OtaDecision = 'upToDate' | 'download' | 'apkRequired'

export function decideOta(remote: OtaVersion, currentBuild: number, apk: number): OtaDecision {
  if (!(remote.build > currentBuild))
    return 'upToDate'
  return apk < remote.minApk
    ? 'apkRequired'
    : 'download'
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`${ORIGIN}${path}`, { cache: 'no-store' })
  if (!res.ok)
    throw new Error(`HTTP ${res.status}`)
  return res.json()
}

export async function fetchOtaUpdate(
  native: OtaNative,
  currentBuild: number,
  onProgress: (progress: { done: number, total: number }) => void,
): Promise<'upToDate' | 'ready' | 'apkRequired'> {
  const [remote, { apk, next }] = await Promise.all([
    getJson<OtaVersion>('/ota/version.json'),
    native.info(),
  ])
  const decision = decideOta(remote, currentBuild, apk)
  if (decision !== 'download')
    return decision
  if (next === String(remote.build))
    return 'ready'
  const manifest = await getJson<OtaVersion & { files: [string, string, string][] }>('/ota/manifest.json')
  const listener = await native.addListener('progress', onProgress)
  try {
    const { ready } = await native.download({
      version: String(manifest.build),
      files: manifest.files,
    })
    return ready ? 'ready' : 'upToDate'
  }
  finally {
    await listener.remove()
  }
}
