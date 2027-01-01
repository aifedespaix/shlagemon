import { describe, expect, it, vi } from 'vitest'
import { isPcSfx, playPcSfx } from './pcSfx'

const kinds = [
  'pcBoot',
  'pcLogin',
  'pcShutdown',
  'pcClick',
  'pcOpen',
  'pcClose',
  'pcNotify',
  'gTap',
  'gMark',
  'gToggle',
  'gSlide',
  'gPush',
  'gWrong',
  'gWin',
  'gLose',
  'gBoom',
  'gChessMove',
  'gChessTake',
  'gCoin',
  'barClink',
  'slotLever',
  'slotTick',
  'slotStop',
  'slotWin',
  'slotJackpot',
  'slotLose',
  'czTab',
  'czPick',
  'czStep',
  'czExchange',
  'czCashOut',
  'czBuy',
  'czDeny',
  'rouSpin',
  'rouBall',
  'rouDrop',
  'rouSweep',
  'czEnter',
  'trTrump',
  'trKing',
  'trTrick',
  'pkKnock',
  'pkAllIn',
  'pkFold',
  'pkPot',
  'bjDeal',
  'bjFlip',
  'bjChip',
  'bjWin',
  'bjNatural',
  'bjPush',
  'bjLose',
  'stepA',
  'stepB',
  'boatHorn',
  'boatStroke',
] as const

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

describe('pcSfx', () => {
  it.each(kinds)('%s is a PC sound and plays without error', (kind) => {
    expect(isPcSfx(kind)).toBe(true)
    const ctx = fakeContext()
    expect(() => playPcSfx(ctx, ctx.destination ?? ({} as AudioNode), kind, 0.5)).not.toThrow()
  })

  it('does not claim combat sounds', () => {
    expect(isPcSfx('click')).toBe(false)
  })
})
