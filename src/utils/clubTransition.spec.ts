import { describe, expect, it } from 'vitest'
import { changeRecord, RAMP_MS, startFlow, stepEnvelope, stepFlow } from './clubTransition'

function run(flow: ReturnType<typeof startFlow>, ms: number, heard = true, calm = false) {
  for (let t = 0; t < ms; t += 16)
    flow = stepFlow(flow, 16, heard, calm)
  return flow
}

describe('clubTransition', () => {
  it('reste immobile tant que rien ne s’entend, puis repart quand même', () => {
    expect(run(startFlow(), 1000, false).amp).toBe(0)
    expect(run(startFlow(), 9000, false).phase).toBe('play')
  })

  it('monte doucement puis à fond', () => {
    const early = run(startFlow(), RAMP_MS / 4)
    expect(early.amp).toBeGreaterThan(0)
    expect(early.amp).toBeLessThan(0.2)
    expect(run(early, RAMP_MS).amp).toBe(1)
  })

  it('se calme sans à-coup au changement de disque, puis passe par la relève', () => {
    let flow = run(startFlow(), RAMP_MS + 1000)
    flow = changeRecord(flow)
    const seen = new Set<string>()
    let previous = flow.amp
    for (let i = 0; i < 60; i++) {
      flow = stepFlow(flow, 16, false, false)
      seen.add(flow.phase)
      expect(Math.abs(flow.amp - previous)).toBeLessThan(0.05)
      previous = flow.amp
    }
    expect(seen).toContain('swap')
    expect(flow.amp).toBe(0)
  })

  it('est au repos à chaque changement de pas', () => {
    expect(stepEnvelope(0, 4000, 500)).toBe(0)
    expect(stepEnvelope(4000, 4000, 500)).toBe(0)
    expect(stepEnvelope(2000, 4000, 500)).toBe(1)
  })
})
