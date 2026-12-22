import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { sfxUrls } from '../src/data/sfx'
import { fileSfxCategory, matchingPreset, SOUND_CATEGORIES, SOUND_PRESETS } from '../src/data/soundCategories'
import { useAudioStore } from '../src/stores/audio'

describe('sound categories', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('files every recorded effect under a known category', () => {
    for (const id of Object.keys(sfxUrls))
      expect(SOUND_CATEGORIES).toContain(fileSfxCategory(id))
    expect(fileSfxCategory('mini-game-enter')).toBe('navigation')
    expect(fileSfxCategory('mini-game-taquin-move')).toBe('village')
    expect(fileSfxCategory('shiny')).toBe('shiny')
  })

  it('keeps only the chosen profile and recognises it back', () => {
    const audio = useAudioStore()
    audio.isSfxEnabled = false
    audio.keepOnly(SOUND_PRESETS.shinyOnly)
    expect(audio.allows('shiny')).toBe(true)
    expect(audio.allows('combat')).toBe(false)
    expect(matchingPreset(audio.mutedCategories)).toBe('shinyOnly')
    audio.setCategory('casino', true)
    expect(matchingPreset(audio.mutedCategories)).toBeNull()
    audio.reset()
    expect(matchingPreset(audio.mutedCategories)).toBe('all')
  })
})
