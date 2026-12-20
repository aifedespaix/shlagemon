import { describe, expect, it } from 'vitest'
import { bestHand, blindsFor, buildPots, evaluate5 } from './poker'
import { act, advisePoker, aiDecide, legalActions, newPokerGame, startHand, totalPot } from './pokerGame'

// carte : couleur × 13 + (rang - 2)
const c = (rank: number, suit: number) => suit * 13 + rank - 2
const hand = (...cs: [number, number][]) => cs.map(([r, s]) => c(r, s))

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

describe('poker : évaluation', () => {
  it('reconnaît toutes les catégories', () => {
    expect(evaluate5(hand([14, 0], [13, 0], [12, 0], [11, 0], [10, 0])).category).toBe('straightFlush')
    expect(evaluate5(hand([9, 0], [9, 1], [9, 2], [9, 3], [2, 0])).category).toBe('quads')
    expect(evaluate5(hand([9, 0], [9, 1], [9, 2], [4, 3], [4, 0])).category).toBe('fullHouse')
    expect(evaluate5(hand([2, 1], [7, 1], [9, 1], [11, 1], [13, 1])).category).toBe('flush')
    expect(evaluate5(hand([5, 0], [6, 1], [7, 2], [8, 3], [9, 0])).category).toBe('straight')
    expect(evaluate5(hand([5, 0], [5, 1], [5, 2], [8, 3], [9, 0])).category).toBe('trips')
    expect(evaluate5(hand([5, 0], [5, 1], [8, 2], [8, 3], [9, 0])).category).toBe('twoPair')
    expect(evaluate5(hand([5, 0], [5, 1], [7, 2], [8, 3], [9, 0])).category).toBe('pair')
    expect(evaluate5(hand([3, 0], [5, 1], [7, 2], [8, 3], [13, 0])).category).toBe('highCard')
  })

  it('la quinte basse (as, 2, 3, 4, 5) est la plus faible des quintes', () => {
    const wheel = evaluate5(hand([14, 0], [2, 1], [3, 2], [4, 3], [5, 0]))
    const six = evaluate5(hand([2, 0], [3, 1], [4, 2], [5, 3], [6, 0]))
    expect(wheel.category).toBe('straight')
    expect(six.score).toBeGreaterThan(wheel.score)
  })

  it('pas de quinte qui boucle (Q K A 2 3)', () => {
    expect(evaluate5(hand([12, 0], [13, 1], [14, 2], [2, 3], [3, 0])).category).toBe('highCard')
  })

  it('ordre des catégories et départage par les kickers', () => {
    const flush = evaluate5(hand([2, 1], [7, 1], [9, 1], [11, 1], [13, 1]))
    const straight = evaluate5(hand([5, 0], [6, 1], [7, 2], [8, 3], [9, 0]))
    expect(flush.score).toBeGreaterThan(straight.score)
    const pairAK = evaluate5(hand([9, 0], [9, 1], [14, 2], [8, 3], [3, 0]))
    const pairAQ = evaluate5(hand([9, 2], [9, 3], [12, 2], [8, 0], [3, 1]))
    expect(pairAK.score).toBeGreaterThan(pairAQ.score)
    const fullA = evaluate5(hand([9, 0], [9, 1], [9, 2], [4, 3], [4, 0]))
    const fullB = evaluate5(hand([8, 0], [8, 1], [8, 2], [14, 3], [14, 0]))
    expect(fullA.score).toBeGreaterThan(fullB.score)
  })

  it('choisit la meilleure main de cinq parmi sept', () => {
    const seven = hand([14, 0], [14, 1], [14, 2], [9, 3], [9, 0], [2, 1], [3, 2])
    expect(bestHand(seven).category).toBe('fullHouse')
    const sf = hand([6, 2], [7, 2], [8, 2], [9, 2], [10, 2], [14, 0], [14, 1])
    expect(bestHand(sf).category).toBe('straightFlush')
  })

  it('deux mains identiques font égalité', () => {
    const a = bestHand(hand([14, 0], [13, 1], [2, 2], [5, 3], [9, 0], [11, 1], [7, 2]))
    const b = bestHand(hand([14, 1], [13, 2], [2, 0], [5, 1], [9, 3], [11, 0], [7, 3]))
    expect(a.score).toBe(b.score)
  })
})

describe('poker : pots', () => {
  it('un seul pot quand tous ont misé autant', () => {
    expect(buildPots([10, 10, 10], [false, false, false])).toEqual([
      {
        amount: 30,
        eligible: [0, 1, 2],
      },
    ])
  })

  it('un tapis court crée un pot annexe', () => {
    const pots = buildPots([20, 50, 50], [false, false, false])
    expect(pots).toEqual([
      {
        amount: 60,
        eligible: [0, 1, 2],
      },
      {
        amount: 60,
        eligible: [1, 2],
      },
    ])
  })

  it('les mises d\'un joueur couché restent dans les pots', () => {
    const pots = buildPots([10, 30, 30], [true, false, false])
    expect(pots.reduce((s, p) => s + p.amount, 0)).toBe(70)
    expect(pots.every(p => !p.eligible.includes(0))).toBe(true)
  })

  it('blinds proportionnelles au tapis', () => {
    expect(blindsFor(100)).toEqual({ small: 3, big: 6 })
  })
})

describe('poker : parties', () => {
  it('les blinds sont postées et les jetons sont conservés main après main', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const rng = seeded(seed)
      const g = newPokerGame(100, [
        'marcon',
        'donald-trompe',
        'glandhi',
        'labbe-biere',
      ], rng)
      let guard = 0
      while (!g.over && guard++ < 4000) {
        if (g.between) {
          if (!startHand(g, rng))
            break
          if (!g.between)
            expect(g.stacks.reduce((s, x) => s + x, 0) + totalPot(g)).toBe(500)
        }
        else if (g.turn === 0) {
          // le joueur suit ou checke
          const l = legalActions(g, 0)
          act(g, l.canCheck
            ? { kind: 'check' }
            : { kind: 'call' })
        }
        else {
          act(g, aiDecide(g, g.turn, rng).action)
        }
      }
      expect(g.stacks.reduce((s, x) => s + x, 0)).toBe(500)
      expect(g.stacks.every(s => s >= 0)).toBe(true)
    }
  })

  it('un seul adversaire qui reste gagne sans abattage', () => {
    const g = newPokerGame(100, [
      'marcon',
      'donald-trompe',
      'glandhi',
      'labbe-biere',
    ], seeded(5))
    startHand(g, seeded(5))
    while (!g.between) act(g, { kind: 'fold' })
    expect(g.result!.showdown).toBeNull()
    expect(g.result!.winners).toHaveLength(1)
  })

  it('un tapis complet ne peut pas être relancé au-delà', () => {
    const g = newPokerGame(100, [
      'marcon',
      'donald-trompe',
      'glandhi',
      'labbe-biere',
    ], seeded(9))
    startHand(g, seeded(9))
    const p = g.turn
    act(g, { kind: 'allin' })
    expect(g.stacks[p]).toBe(0)
    expect(g.allIn[p]).toBe(true)
  })
})

describe('poker : conseil', () => {
  it('conseille toujours une action légale', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const rng = seeded(seed)
      const g = newPokerGame(100, [
        'marcon',
        'donald-trompe',
        'glandhi',
        'labbe-biere',
      ], rng)
      startHand(g, rng)
      let guard = 0
      while (!g.between && guard++ < 200) {
        if (g.turn === 0) {
          const adv = advisePoker(g)
          const l = legalActions(g, 0)
          if (adv.action.kind === 'check')
            expect(l.canCheck).toBe(true)
          if (adv.action.kind === 'raise')
            expect(adv.action.to!).toBeGreaterThanOrEqual(l.minRaiseTo)
          expect(act(g, adv.action)).toBe(true)
        }
        else {
          act(g, aiDecide(g, g.turn, rng).action)
        }
      }
    }
  })
})
