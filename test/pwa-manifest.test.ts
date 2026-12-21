import { describe, expect, it } from 'vitest'
import { manifest } from '../src/pwa/manifest'

const expectedScreenshots = [
  { src: '/screenshots/wide-combat.jpg', sizes: '1280x720', form_factor: 'wide' },
  { src: '/screenshots/wide-map.jpg', sizes: '1280x720', form_factor: 'wide' },
  { src: '/screenshots/wide-detail.jpg', sizes: '1280x720', form_factor: 'wide' },
  { src: '/screenshots/wide-village.jpg', sizes: '1280x720', form_factor: 'wide' },
  { src: '/screenshots/narrow-combat.jpg', sizes: '720x1280', form_factor: 'narrow' },
  { src: '/screenshots/narrow-map.jpg', sizes: '720x1280', form_factor: 'narrow' },
  { src: '/screenshots/narrow-dex.jpg', sizes: '720x1280', form_factor: 'narrow' },
  { src: '/screenshots/narrow-detail.jpg', sizes: '720x1280', form_factor: 'narrow' },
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
    for (const [index, expected] of expectedScreenshots.entries()) {
      const screenshot = manifest.screenshots[index]
      expect(screenshot.src).toBe(expected.src)
      expect(screenshot.sizes).toBe(expected.sizes)
      expect(screenshot.form_factor).toBe(expected.form_factor)
      expect(screenshot.type).toBe('image/jpeg')
      expect(screenshot.label).toBeTruthy()
    }
  })
})
