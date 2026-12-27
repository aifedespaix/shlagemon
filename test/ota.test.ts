import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { appBundle, writeOtaManifest } from '../scripts/apk/bundle.mjs'
import { decideOta, wasJustUpdated } from '../src/utils/ota'

function fakeDist(files: Record<string, string>) {
  const dist = mkdtempSync(join(tmpdir(), 'ota-'))
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dist, path)), { recursive: true })
    writeFileSync(join(dist, path), content)
  }
  return dist
}

describe('mise à jour de l\'appli', () => {
  it('ne télécharge qu\'une version plus récente et compatible', () => {
    expect(decideOta({ build: 10, minApk: 0 }, 10, 5)).toBe('upToDate')
    expect(decideOta({ build: 11, minApk: 5 }, 10, 5)).toBe('download')
    expect(decideOta({ build: 11, minApk: 6 }, 10, 5)).toBe('apkRequired')
  })

  it('publie exactement les fichiers que l\'APK embarque', () => {
    const dist = fakeDist({
      'index.html': '<p>/assets/a-1.ogg</p>',
      'fr.html': 'x',
      'sw.js': 'x',
      'assets/a-1.ogg': 'son',
      'audio/a.ogg': 'son',
      'shlagemons/a/a.png': 'png',
      'shlagemons/a/a.webp': 'webp',
    })
    const { files, removed } = appBundle(dist)
    expect([
      ...files.keys(),
    ].sort()).toEqual(['audio/a.ogg', 'index.html', 'shlagemons/a/a.webp'])
    expect(removed.sort()).toEqual([
      'assets/a-1.ogg',
      'fr.html',
      'shlagemons/a/a.png',
      'sw.js',
    ])

    writeOtaManifest(dist, 42)
    const manifest = JSON.parse(readFileSync(join(dist, 'ota/manifest.json'), 'utf8'))
    expect(manifest.build).toBe(42)
    for (const [path, sha256, url] of manifest.files as [string, string, string][]) {
      const local = url.replace(/^https:\/\/[^/]+\//, '')
      expect(createHash('sha256').update(readFileSync(join(dist, local))).digest('hex'), path).toBe(sha256)
    }
    rmSync(dist, { recursive: true })
  })
})

describe('wasJustUpdated', () => {
  it('annonce une mise à jour quand le build change, et la première reçue par l\'APK 5', () => {
    expect(wasJustUpdated('a', 'b', 6)).toBe(true)
    expect(wasJustUpdated('a', 'a', 6)).toBe(false)
    expect(wasJustUpdated(null, 'b', 5)).toBe(true)
    expect(wasJustUpdated(null, 'b', 6)).toBe(false)
  })
})
