import { describe, expect, it } from 'vitest'
import { SCRATCH_SECONDS, scratchPosition, scratchSamples } from './scratch'

describe('scratch', () => {
  it('goes back and forth, then throws the record forward', () => {
    expect(scratchPosition(0)).toBe(0)
    expect(scratchPosition(0.16)).toBeCloseTo(0.24)
    expect(scratchPosition(0.3)).toBeLessThan(0)
    expect(scratchPosition(1)).toBeCloseTo(0.55)
  })

  it('stays within range, even at the edges of the track', () => {
    const channel = new Float32Array(1000).fill(1)
    const samples = scratchSamples(channel, 0, 1000, () => 1)
    expect(samples).toHaveLength(Math.round(SCRATCH_SECONDS * 1000))
    expect(samples.every(v => v >= -1 && v <= 1)).toBe(true)
    expect(samples.some(v => v !== 0)).toBe(true)
  })
})
