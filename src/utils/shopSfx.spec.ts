import { describe, expect, it, vi } from 'vitest'
import { isShopSfx, playShopSfx, shopSfxKinds } from './shopSfx'

/** A context that accepts every call, to check each recipe runs to the end. */
function fakeContext() {
  const param = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  })
  const node = (): Record<string, unknown> => {
    const n: Record<string, unknown> = {
      connect: vi.fn(() => n),
      disconnect: vi.fn(),
      start: vi.fn(),
      stop: vi.fn(),
      gain: param(),
      frequency: param(),
      Q: param(),
    }
    return n
  }
  return {
    currentTime: 0,
    sampleRate: 8000,
    createGain: node,
    createOscillator: node,
    createBiquadFilter: node,
    createBufferSource: node,
    createBuffer: () => ({
      getChannelData: () => new Float32Array(1600),
    }),
  } as unknown as BaseAudioContext
}

describe('shopSfx', () => {
  it.each(shopSfxKinds)('%s plays without error', (kind) => {
    expect(isShopSfx(kind)).toBe(true)
    expect(() => playShopSfx(fakeContext(), {} as AudioNode, kind, 0.5)).not.toThrow()
  })

  it('does not claim other sounds', () => {
    expect(isShopSfx('click')).toBe(false)
    expect(isShopSfx('czBuy')).toBe(false)
  })
})
