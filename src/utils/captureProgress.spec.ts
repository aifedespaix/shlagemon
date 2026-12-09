import { describe, expect, it } from 'vitest'
import { captureSegments } from './captureProgress'

describe('captureSegments', () => {
  it('lancer : premier segment actif', () => {
    expect(captureSegments({ phase: 'throw', n: 0, shakes: 3 })).toEqual([
      'active',
      'todo',
      'todo',
      'todo',
      'todo',
    ])
  })
  it('secousse 2 : lancer, aspiration et secousse 1 faits', () => {
    expect(captureSegments({ phase: 'shake', n: 2, shakes: 3 })).toEqual([
      'done',
      'done',
      'done',
      'active',
      'todo',
    ])
  })
  it('capturé : tout est fait', () => {
    expect(captureSegments({ phase: 'caught', n: 3, shakes: 3 })).toEqual(['done', 'done', 'done', 'done', 'done'])
  })
  it('échappé après 2 secousses : le segment 4 casse, le reste est barré', () => {
    expect(captureSegments({ phase: 'escape', n: 2, shakes: 2 })).toEqual(['done', 'done', 'done', 'fail', 'skip'])
  })
})
