import { describe, expect, it } from 'vitest'
import { parseApkRelease } from '../src/utils/apkRelease'

describe('parseApkRelease', () => {
  const assets = [
    { name: 'shlagemon.apk', browser_download_url: 'https://example.test/a.apk', size: 12 },
  ]

  it('lit la version et le fichier', () => {
    expect(parseApkRelease({ tag_name: 'android-v7', assets })).toEqual({ version: 7, url: 'https://example.test/a.apk', size: 12 })
  })

  it('ignore une release sans APK ou sans étiquette attendue', () => {
    expect(parseApkRelease({ tag_name: 'v1.0', assets })).toBeNull()
    expect(parseApkRelease({ tag_name: 'android-v7', assets: [] })).toBeNull()
  })
})
