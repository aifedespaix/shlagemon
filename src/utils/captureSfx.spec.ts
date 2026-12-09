import type { CaptureSfxKind } from '~/utils/synthSfx'
import { describe, expect, it } from 'vitest'
import { captureResultSfx, captureShakeSfx } from '~/utils/captureSfx'
import { playSynthSfx } from '~/utils/synthSfx'

describe('captureResultSfx', () => {
  it('plays the boing on a failure, whatever the mon is', () => {
    expect(captureResultSfx({ success: false, duplicate: true, shiny: true })).toBe('capFail')
  })
  it('prefers the shiny arpeggio, even on a duplicate', () => {
    expect(captureResultSfx({ success: true, duplicate: true, shiny: true })).toBe('capShiny')
  })
  it('plays the short neutral note on a duplicate', () => {
    expect(captureResultSfx({ success: true, duplicate: true, shiny: false })).toBe('capDupe')
  })
  it('plays the victory jingle on a fresh catch', () => {
    expect(captureResultSfx({ success: true, duplicate: false, shiny: false })).toBe('capCatch')
  })
})

describe('captureShakeSfx', () => {
  it('maps shakes 1/2/3 to distinct sounds, clamped', () => {
    expect(captureShakeSfx(1)).toBe('capShake1')
    expect(captureShakeSfx(2)).toBe('capShake2')
    expect(captureShakeSfx(3)).toBe('capShake3')
    expect(captureShakeSfx(0)).toBe('capShake1')
    expect(captureShakeSfx(9)).toBe('capShake3')
  })
})

/** Nœud audio factice : tout paramètre et toute méthode sont acceptés. */
function fakeNode(): any {
  const target: any = () => fakeNode()
  return new Proxy(target, {
    get: (_t, prop) => (prop === 'connect'
      ? (n: any) => n ?? fakeNode()
      : (prop in _t
          ? _t[prop]
          : fakeNode())),
    set: () => true,
  })
}

describe('capture synth sounds', () => {
  const kinds: CaptureSfxKind[] = [
    'capThrow',
    'capSuck',
    'capShake1',
    'capShake2',
    'capShake3',
    'capCatch',
    'capDupe',
    'capShiny',
    'capFail',
    'capLock',
  ]
  it.each(kinds)('%s builds its audio graph without throwing', (kind) => {
    const ctx: any = {
      currentTime: 0,
      sampleRate: 8000,
      createBuffer: () => ({
        getChannelData: () => new Float32Array(1600),
      }),
      createGain: fakeNode,
      createOscillator: fakeNode,
      createBufferSource: fakeNode,
      createBiquadFilter: fakeNode,
    }
    expect(() => playSynthSfx(ctx, fakeNode(), kind, 0.5)).not.toThrow()
  })
  it('does nothing at zero volume', () => {
    const ctx: any = {
      createGain: () => { throw new Error('should not run') },
    }
    expect(() => playSynthSfx(ctx, fakeNode(), 'capCatch', 0)).not.toThrow()
  })
})
