import { describe, expect, it } from 'vitest'
import {
  buildDeck,
  cardPoints,
  deal,
  discardable,
  distribute,
  playableCards,
  pointsToChips,
  scoreDeal,
  suitCard,
  sumPoints,
  TAROT_EXCUSE,
  trickWinner,
  trumpCard,
} from './tarot'
import { adviseBid, adviseCall, adviseDiscard, aiStep, callKing, chooseCard, doDiscard, legalCards, newTarotGame, placeBid, playCard } from './tarotGame'

function seeded(seed: number) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296
    return s / 4294967296
  }
}

describe('tarot : cartes', () => {
  it('le jeu a 78 cartes pour 91 points', () => {
    expect(buildDeck()).toHaveLength(78)
    expect(sumPoints(buildDeck())).toBe(91)
  })

  it('la donne distribue 5 × 15 cartes et un chien de 3, sans doublon', () => {
    const d = deal(seeded(3))
    expect(d.hands.every(h => h.length === 15)).toBe(true)
    expect(d.dog).toHaveLength(3)
    expect(new Set([
      ...d.hands.flat(),
      ...d.dog,
    ]).size).toBe(78)
  })

  it('valeurs des figures et des bouts', () => {
    expect(cardPoints(suitCard('h', 14))).toBe(4.5)
    expect(cardPoints(suitCard('h', 13))).toBe(3.5)
    expect(cardPoints(suitCard('h', 12))).toBe(2.5)
    expect(cardPoints(suitCard('h', 11))).toBe(1.5)
    expect(cardPoints(trumpCard(21))).toBe(4.5)
    expect(cardPoints(trumpCard(1))).toBe(4.5)
    expect(cardPoints(TAROT_EXCUSE)).toBe(4.5)
    expect(cardPoints(trumpCard(7))).toBe(0.5)
  })
})

describe('tarot : levées', () => {
  const h = (r: number) => suitCard('h', r)
  const s = (r: number) => suitCard('s', r)

  it('on fournit la couleur demandée', () => {
    const trick = [
      {
        player: 1,
        card: h(5),
      },
    ]
    const legal = playableCards([
      h(2),
      s(9),
      trumpCard(4),
    ], trick)
    expect(legal).toEqual([
      h(2),
    ])
  })

  it('sans la couleur, on coupe', () => {
    const legal = playableCards([
      s(9),
      trumpCard(4),
      trumpCard(9),
    ], [
      {
        player: 1,
        card: h(5),
      },
    ])
    expect(legal.sort()).toEqual([
      trumpCard(4),
      trumpCard(9),
    ].sort())
  })

  it('sans couleur ni atout, tout est permis', () => {
    expect(playableCards([
      s(9),
      s(2),
    ], [
      {
        player: 1,
        card: h(5),
      },
    ])).toHaveLength(2)
  })

  it('on surmonte un atout quand on peut', () => {
    const legal = playableCards([
      trumpCard(3),
      trumpCard(12),
      s(2),
    ], [
      {
        player: 1,
        card: trumpCard(8),
      },
    ])
    expect(legal).toEqual([
      trumpCard(12),
    ])
  })

  it('on sous-coupe quand on ne peut pas surmonter', () => {
    const legal = playableCards([
      trumpCard(3),
      trumpCard(5),
      s(2),
    ], [
      {
        player: 1,
        card: trumpCard(8),
      },
    ])
    expect(legal.sort()).toEqual([
      trumpCard(3),
      trumpCard(5),
    ].sort())
  })

  it('l\'excuse est toujours jouable et ne remporte jamais le pli', () => {
    const trick = [
      {
        player: 1,
        card: h(5),
      },
    ]
    expect(playableCards([
      TAROT_EXCUSE,
      h(2),
    ], trick)).toContain(TAROT_EXCUSE)
    expect(trickWinner([
      { player: 0, card: TAROT_EXCUSE },
      {
        player: 1,
        card: h(3),
      },
      {
        player: 2,
        card: h(9),
      },
    ])).toBe(2)
  })

  it('l\'excuse en tête laisse la carte suivante fixer la couleur', () => {
    const trick = [
      { player: 0, card: TAROT_EXCUSE },
      {
        player: 1,
        card: h(3),
      },
    ]
    expect(playableCards([
      h(8),
      s(2),
    ], trick)).toEqual([
      h(8),
    ])
  })

  it('le plus gros atout gagne, sinon la plus haute de la couleur demandée', () => {
    expect(trickWinner([
      {
        player: 0,
        card: h(14),
      },
      {
        player: 1,
        card: trumpCard(2),
      },
      {
        player: 2,
        card: trumpCard(9),
      },
    ])).toBe(2)
    expect(trickWinner([
      {
        player: 0,
        card: h(5),
      },
      {
        player: 1,
        card: s(14),
      },
      {
        player: 2,
        card: h(9),
      },
    ])).toBe(2)
  })

  it('l\'écart exclut rois, bouts et atouts quand on a mieux à écarter', () => {
    const hand = [
      h(14),
      trumpCard(1),
      trumpCard(9),
      h(2),
      h(3),
      s(4),
      s(5),
    ]
    expect(discardable(hand).sort()).toEqual([
      h(2),
      h(3),
      s(4),
      s(5),
    ].sort())
  })
})

describe('tarot : décompte', () => {
  const camp = [true, false, false, false, false]

  it('contrat rempli : (25 + écart) × multiplicateur', () => {
    // 3 bouts = 36 points requis ; on fait 41,5 → écart 5,5 arrondi à 6
    const cards = [
      trumpCard(1),
      trumpCard(21),
      TAROT_EXCUSE,
      suitCard('h', 14),
      suitCard('h', 13),
      suitCard('h', 12),
      suitCard('h', 11),
      suitCard('s', 14),
      suitCard('s', 13),
      suitCard('d', 14),
      suitCard('d', 13),
    ]
    const sc = scoreDeal({
      bid: 2,
      takerCards: cards,
      lastTrick: [],
      winnerIsTaker: true,
      takerCamp: camp,
    })
    expect(sc.oudlers).toBe(3)
    expect(sc.needed).toBe(36)
    expect(sc.won).toBe(true)
    expect(sc.contract).toBe((25 + Math.round(sc.diff)) * 2)
  })

  it('contrat chuté : négatif', () => {
    const sc = scoreDeal({
      bid: 1,
      takerCards: [
        suitCard('h', 2),
      ],
      lastTrick: [],
      winnerIsTaker: false,
      takerCamp: camp,
    })
    expect(sc.won).toBe(false)
    expect(sc.contract).toBeLessThan(0)
  })

  it('petit au bout : +10 pour le camp qui gagne le dernier pli avec', () => {
    const last = [
      {
        player: 0,
        card: trumpCard(1),
      },
      {
        player: 1,
        card: suitCard('h', 2),
      },
    ]
    const sc = scoreDeal({
      bid: 1,
      takerCards: [
        trumpCard(1),
        trumpCard(21),
        TAROT_EXCUSE,
      ],
      lastTrick: last,
      winnerIsTaker: true,
      takerCamp: camp,
    })
    expect(sc.petitAuBout).toBe(1)
  })

  it('le petit pris par l\'adversaire ne rapporte rien', () => {
    const last = [
      {
        player: 0,
        card: trumpCard(1),
      },
      {
        player: 1,
        card: trumpCard(5),
      },
    ]
    const sc = scoreDeal({
      bid: 1,
      takerCards: [],
      lastTrick: last,
      winnerIsTaker: false,
      takerCamp: camp,
    })
    expect(sc.petitAuBout).toBe(0)
  })

  it('la répartition est à somme nulle, seul ou avec un allié', () => {
    expect(distribute(50, 0, 2).reduce((a, b) => a + b, 0)).toBe(0)
    expect(distribute(50, 0, null).reduce((a, b) => a + b, 0)).toBe(0)
    expect(distribute(50, 0, 0)[0]).toBe(200)
    expect(distribute(50, 0, 2)).toEqual([100, -50, 50, -50, -50])
  })

  it('la perte est bornée au dépôt, pas le gain', () => {
    expect(pointsToChips(100, 10)).toBe(10)
    expect(pointsToChips(100000, 10)).toBe(10000)
    expect(pointsToChips(-100000, 10)).toBe(-40)
  })
})

describe('tarot : une partie entière jouée par l\'IA', () => {
  it('se termine toujours avec 91 points répartis et une somme nulle', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const rng = seeded(seed)
      const g = newTarotGame(10, [
        'marcon',
        'donald-trompe',
        'glandhi',
        'labbe-biere',
      ], rng)
      let guard = 0
      while (g.phase !== 'done' && guard++ < 2000) {
        if (g.turn === 0) {
          // le joueur : passe, défausse, appelle ou joue la première carte légale
          if (g.phase === 'bid') {
            placeBid(g, 0, rng)
          }
          else if (g.phase === 'discard') {
            doDiscard(g, discardable(g.hands[0]).slice(0, 3))
          }
          else if (g.phase === 'call') {
            callKing(g, 'h')
          }
          else {
            playCard(g, legalCards(g, 0)[0])
          }
        }
        else {
          aiStep(g, rng)
        }
      }
      expect(g.phase).toBe('done')
      const total = g.piles.flat().length + g.discard.length + (g.bid >= 3
        ? 3
        : 0)
      expect(total).toBe(78)
      expect(g.result!.deltas.reduce((a, b) => a + b, 0)).toBe(0)
      expect(g.result!.chips).toBeGreaterThanOrEqual(-40)
    }
  })
})

describe('tarot : conseils', () => {
  it('conseille une enchère valide, un écart légal et un roi à appeler', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const g = newTarotGame(10, [
        'marcon',
        'glandhi',
        'labbe-biere',
        'donald-trompe',
      ], seeded(seed))
      const a = adviseBid(g)
      expect(a.bid === 0 || a.bid > 0).toBe(true)
      const d = adviseDiscard({
        ...g,
        hands: [
          [
            ...g.hands[0],
            ...g.dog,
          ],
          ...g.hands.slice(1),
        ],
      })
      expect(d).toHaveLength(3)
      expect(['h', 'd', 's', 'c']).toContain(adviseCall(g))
    }
  })

  it('la carte conseillée est toujours jouable', () => {
    const rng = seeded(4)
    const g = newTarotGame(10, [
      'marcon',
      'glandhi',
      'labbe-biere',
      'donald-trompe',
    ], rng)
    let guard = 0
    while (g.phase !== 'done' && guard++ < 2000) {
      if (g.turn === 0 && g.phase === 'play') {
        const adv = chooseCard(g, 0, () => 0.5)
        expect(legalCards(g, 0)).toContain(adv.card)
        playCard(g, adv.card)
      }
      else if (g.turn === 0 && g.phase === 'bid') {
        placeBid(g, 0, rng)
      }
      else if (g.turn === 0 && g.phase === 'discard') {
        doDiscard(g, discardable(g.hands[0]).slice(0, 3))
      }
      else if (g.turn === 0 && g.phase === 'call') {
        callKing(g, 'h')
      }
      else {
        aiStep(g, rng)
      }
    }
    expect(g.phase).toBe('done')
  })
})
