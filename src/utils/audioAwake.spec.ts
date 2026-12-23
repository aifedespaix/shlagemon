import { Howler } from 'howler'
import { describe, expect, it } from 'vitest'
import { keepAudioAwake } from './audioAwake'

describe('keepAudioAwake', () => {
  it('ne rend la veille à Howler que quand tout le monde a relâché', () => {
    Howler.autoSuspend = true
    const first = keepAudioAwake()
    const second = keepAudioAwake()
    expect(Howler.autoSuspend).toBe(false)
    first()
    first()
    expect(Howler.autoSuspend).toBe(false)
    second()
    expect(Howler.autoSuspend).toBe(true)
  })
})
