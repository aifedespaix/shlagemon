import { describe, expect, it } from 'vitest'
import { manifest } from '../src/pwa/manifest'

const expectedScreenshots = [
  '/screenshots/battle.jpg',
  '/screenshots/detail.jpg',
  '/screenshots/dialog.jpg',
  '/screenshots/shop.jpg',
  '/screenshots/with-map.jpg',
] as const

describe('pwa manifest', () => {
  it('declares the app identity and entry point', () => {
    expect(manifest.start_url).toBe('/')
    expect(manifest.scope).toBe('/')
    expect(manifest.display).toBe('standalone')
    expect(manifest.lang).toBe('en')
    expect(manifest.short_name).toBe('Shlagémon')
  })

  it('lists the store screenshots', () => {
    expect(manifest.screenshots).toHaveLength(expectedScreenshots.length)
    for (const [index, src] of expectedScreenshots.entries()) {
      const screenshot = manifest.screenshots[index]
      expect(screenshot.src).toBe(src)
      expect(screenshot.sizes).toBe('1200x800')
      expect(screenshot.type).toBe('image/jpeg')
    }
  })
})
