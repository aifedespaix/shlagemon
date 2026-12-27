import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useAppeauStore } from '~/stores/appeau'
import { act, aiDecide, legalActions, quitTable, startHand } from '~/utils/casino/pokerGame'
import { discardable } from '~/utils/casino/tarot'
import { aiStep, callKing, doDiscard, legalCards, placeBid, playCard } from '~/utils/casino/tarotGame'

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

describe('casino store : tarot et poker', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('le tarot retire le dépôt, puis rend le dépôt plus le résultat', () => {
    const casino = useCasinoStore()
    casino.chips = 1000
    const rng = seeded(7)
    expect(casino.tarotStart(10, [
      'marcon',
      'glandhi',
      'labbe-biere',
      'donald-trompe',
    ], rng)).toBe(true)
    expect(casino.chips).toBe(960)
    expect(casino.tarotStart(10)).toBe(false)
    let guard = 0
    while (casino.tarot && casino.tarot.phase !== 'done' && guard++ < 2000) {
      const s = casino.tarot
      if (s.turn !== 0) {
        casino.tarotRun(x => aiStep(x, rng))
      }
      else if (s.phase === 'bid') {
        casino.tarotRun(x => placeBid(x, 0, rng))
      }
      else if (s.phase === 'discard') {
        casino.tarotRun(x => doDiscard(x, discardable(x.hands[0]).slice(0, 3)))
      }
      else if (s.phase === 'call') {
        casino.tarotRun(x => callKing(x, 'h'))
      }
      else {
        casino.tarotRun(x => playCard(x, legalCards(x, 0)[0]))
      }
    }
    expect(casino.tarot?.phase).toBe('done')
    expect(casino.tarotPaid).toBe(true)
    expect(casino.chips).toBe(960 + 40 + (casino.tarot?.result?.chips ?? 0))
    casino.tarotLeave()
    expect(casino.tarotLive).toBe(false)
  })

  it('abandonner le tarot fait perdre le dépôt', () => {
    const casino = useCasinoStore()
    casino.chips = 100
    casino.tarotStart(5, [
      'marcon',
      'glandhi',
      'labbe-biere',
      'donald-trompe',
    ], seeded(1))
    expect(casino.chips).toBe(80)
    casino.tarotLeave()
    expect(casino.chips).toBe(80)
  })

  it('refuse de s\'asseoir sans assez de jetons', () => {
    const casino = useCasinoStore()
    casino.chips = 10
    expect(casino.tarotStart(5)).toBe(false)
    expect(casino.pokerStart(20)).toBe(false)
    expect(casino.chips).toBe(10)
  })

  it('le poker retire le tapis et rend ce qui reste en fin de partie', () => {
    const casino = useCasinoStore()
    casino.chips = 500
    const rng = seeded(11)
    expect(casino.pokerStart(100, [
      'marcon',
      'glandhi',
      'labbe-biere',
      'donald-trompe',
    ], rng)).toBe(true)
    expect(casino.chips).toBe(400)
    let guard = 0
    while (casino.poker && !casino.poker.over && guard++ < 6000) {
      const s = casino.poker
      if (s.between) {
        casino.pokerRun(x => startHand(x, rng))
      }
      else if (s.turn === 0) {
        const l = legalActions(s, 0)
        casino.pokerRun(x => act(x, l.canCheck
          ? { kind: 'check' }
          : { kind: 'call' }))
      }
      else {
        casino.pokerRun(x => act(x, aiDecide(x, x.turn, rng).action))
      }
    }
    expect(casino.pokerPaid).toBe(true)
    const stack = casino.poker!.stacks[0]
    expect(casino.chips).toBe(400 + stack)
  })

  it('après deux parties perdues pendant la quête, la suivante est gagnée d\'avance', () => {
    const casino = useCasinoStore()
    const appeau = useAppeauStore()
    appeau.tier = 2
    appeau.step = 2
    appeau.baseline = 0
    casino.chips = 1000
    const rng = seeded(3)
    for (let i = 0; i < 2; i++) {
      expect(casino.pokerFreeWin).toBe(false)
      casino.pokerStart(100, undefined, rng)
      casino.pokerRun(x => quitTable(x))
      casino.pokerLeave()
    }
    expect(casino.pokerFreeWin).toBe(true)
    for (let seed = 1; seed <= 40; seed++) {
      casino.pokerLosses = 2
      casino.chips = 1000
      casino.pokerStart(100, undefined, seeded(seed))
      casino.pokerRun(x => startHand(x, seeded(seed * 7)))
      let guard = 0
      while (!casino.poker!.between && guard++ < 200) {
        const s = casino.poker!
        const l = legalActions(s, s.turn)
        const call = {
          kind: l.canCheck ? 'check' as const : 'call' as const,
        }
        casino.pokerRun(x => act(x, s.turn === 0
          ? call
          : aiDecide(x, x.turn, rng).action))
      }
      expect(casino.poker!.stacks[0]).toBeGreaterThan(100)
      casino.pokerRun(x => quitTable(x))
      expect(casino.pokerLosses).toBe(0)
      casino.pokerLeave()
    }
  })
})
