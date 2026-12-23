import type { Item } from '~/type/item'
import { describe, expect, it } from 'vitest'
import { emmosuceSpecials } from '~/data/emmosuceSpecials'
import { allItems } from '~/data/items'
import { lootFamilies } from '~/utils/lootFloor'
import { buildShelf, buildWanted, buyPoints, dailyMultiplier, DONATION_RATE, donationGroup, donationPoints, EMM_DISCOUNTS, EMM_MAX_EVOLUTION, hourKey, HOURLY_CAP, isTradable, itemRarity, levelFor, quoteDonation, rollEggPack, specialOpen, specialPrice, tierCatalog, uselessReason } from './emmosuce'

const items: Item[] = [
  {
    id: 'a',
    name: 'a' as any,
    description: 'a' as any,
    price: 100,
  },
  {
    id: 'b',
    name: 'b' as any,
    description: 'b' as any,
    price: 5000,
  },
  {
    id: 'c',
    name: 'c' as any,
    description: 'c' as any,
    price: 50000,
  },
  {
    id: 'd',
    name: 'd' as any,
    description: 'd' as any,
    price: 500000,
  },
  {
    id: 'u',
    name: 'u' as any,
    description: 'u' as any,
    price: 10,
    unique: true,
  },
]

describe('emmosuce', () => {
  it('niveaux de cagnotte', () => {
    expect(levelFor(0)).toBe(0)
    expect(levelFor(99)).toBe(0)
    expect(levelFor(100)).toBe(1)
    expect(levelFor(5000)).toBe(4)
  })

  it('l\'étal est identique pour une même heure et ne change pas d\'objet avec le niveau', () => {
    const h = hourKey(Date.UTC(2026, 11, 13, 10))
    const a = buildShelf(h, 0, items)
    const b = buildShelf(h, 0, items)
    const c = buildShelf(h, 4, items)
    expect(a).toEqual(b)
    expect(a.map(s => s.itemId)).toEqual(c.map(s => s.itemId))
    expect(a.filter(s => s.lockedUntil === null)).toHaveLength(4)
    expect(c.filter(s => s.lockedUntil === null)).toHaveLength(8)
  })

  it('l\'étal ne plante jamais quand il n\'y a aucun objet commun (paliers sup. possédés) ni aucun objet', () => {
    const pricey = items.filter(i => (i.price ?? 0) >= 1000)
    expect(pricey.length).toBeGreaterThan(0)
    for (let h = 0; h < 200; h++) {
      const shelf = buildShelf(h, 2, pricey)
      expect(shelf).toHaveLength(8)
      expect(shelf.every(s => pricey.some(i => i.id === s.itemId))).toBe(true)
    }
    expect(buildShelf(1, 2, [])).toEqual([])
  })

  it('l\'étal ne répète aucun objet et limite les objets d\'évolution, même avec les hyper paliers', () => {
    const floors = Object.fromEntries(Object.keys(lootFamilies).map(f => [f, 2]))
    const late = tierCatalog(allItems.filter(isTradable), floors)
    const early = tierCatalog(allItems.filter(isTradable), {})
    for (const catalog of [early, late]) {
      for (let h = 0; h < 500; h++) {
        const ids = buildShelf(h, 4, catalog).map(s => s.itemId)
        expect(new Set(ids).size).toBe(8)
        expect(ids.filter(id => allItems.find(i => i.id === id)?.type === 'evolution').length).toBeLessThanOrEqual(EMM_MAX_EVOLUTION)
      }
    }
  })

  it('la remise reste dans la fourchette du niveau et sous 60 %', () => {
    for (let lvl = 0; lvl < 5; lvl++) {
      for (let h = 0; h < 40; h++) {
        for (const s of buildShelf(h, lvl, items)) {
          expect(s.discount).toBeGreaterThanOrEqual(EMM_DISCOUNTS[lvl][0])
          expect(s.discount).toBeLessThanOrEqual(EMM_DISCOUNTS[lvl][1])
          expect(s.discount).toBeLessThanOrEqual(60)
        }
      }
    }
  })

  it('exclut les uniques et classe les raretés', () => {
    expect(isTradable(items[4])).toBe(false)
    expect(items.slice(0, 4).map(itemRarity)).toEqual([0, 1, 2, 3])
  })

  it('un don ne vaut jamais plus que 30 % : acheter puis redonner perd', () => {
    expect(DONATION_RATE).toBeLessThan(1 - 0.6 + 0.001)
    expect(donationPoints(items[0])).toBe(1)
  })

  it('range les objets inutiles et les surplus', () => {
    const evo = {
      id: 'e',
      name: 'e' as any,
      description: 'e' as any,
      price: 25,
      currency: 'shlagidiamond',
      type: 'evolution',
    } as Item
    expect(donationGroup(evo, 3, { kind: 'evolution' })).toEqual({ group: 'useless', donatable: 3 })
    expect(donationGroup(items[0], 14, null)).toEqual({ group: 'surplus', donatable: 4 })
    expect(donationGroup(items[0], 4, null).donatable).toBe(0)
  })
})

describe('uselessReason', () => {
  const mk = (id: string, type: string, price: number, extra: Record<string, unknown> = {}) =>
    ({
      id,
      name: id as any,
      description: id as any,
      type,
      power: price,
      price,
      ...extra,
    }) as Item
  const potion = mk('potion', 'heal', 100)
  const superP = mk('super-potion', 'heal', 1000)
  const hyperP = mk('hyper-potion', 'heal', 10000)
  const atk = mk('attack-potion', 'attack', 60)
  const ball = mk('shlageball', 'ball', 10, { type: undefined, power: undefined, catchBonus: 1 })
  const hyperBall = mk('hyper-shlageball', 'ball', 10000, { type: undefined, power: undefined, catchBonus: 3 })
  const master = mk('master', 'ball', 100, {
    type: undefined,
    power: undefined,
    catchBonus: 999,
    currency: 'shlagpur',
  })
  const shlagPotion = mk('shlag-potion', 'heal', 1000, { currency: 'shlagpur' })
  const stone = mk('pierre', 'evolution', 10, { power: undefined, currency: 'shlagidiamond' })
  const catalog = [
    potion,
    superP,
    hyperP,
    atk,
    ball,
    hyperBall,
    master,
    shlagPotion,
    stone,
  ]
  const ctx = (owned: string[], captured: string[] = []) => ({
    catalog,
    owned: (id: string) => owned.includes(id)
      ? 1
      : 0,
    evolutionTargets: new Map([
      [
        'pierre',
        ['a', 'b'],
      ],
    ]),
    capturedBaseIds: new Set(captured),
  })

  it('palier inférieur inutile seulement si on possède mieux', () => {
    expect(uselessReason(potion, ctx(['potion', 'super-potion']))).toEqual({ kind: 'tier', betterId: 'super-potion' })
    expect(uselessReason(superP, ctx(['super-potion', 'hyper-potion']))).toEqual({ kind: 'tier', betterId: 'hyper-potion' })
    expect(uselessReason(potion, ctx(['potion', 'super-potion', 'hyper-potion']))).toEqual({ kind: 'tier', betterId: 'hyper-potion' })
  })

  it('ne propose jamais le plus haut palier possédé', () => {
    expect(uselessReason(hyperP, ctx(['hyper-potion', 'potion']))).toBeNull()
    expect(uselessReason(superP, ctx(['super-potion']))).toBeNull()
  })

  it('ne mélange pas les familles', () => {
    expect(uselessReason(atk, ctx(['attack-potion', 'hyper-potion']))).toBeNull()
  })

  it('les balls suivent la même règle, la master ball reste à part', () => {
    expect(uselessReason(ball, ctx(['shlageball', 'hyper-shlageball']))).toEqual({ kind: 'tier', betterId: 'hyper-shlageball' })
    expect(uselessReason(ball, ctx(['shlageball', 'master']))).toBeNull()
    expect(uselessReason(master, ctx(['master', 'hyper-shlageball']))).toBeNull()
  })

  it('une autre monnaie n\'est jamais comparée', () => {
    expect(uselessReason(shlagPotion, ctx(['shlag-potion', 'hyper-potion']))).toBeNull()
    expect(uselessReason(potion, ctx(['potion', 'shlag-potion']))).toBeNull()
  })

  it('pierre d\'évolution inutile quand toutes les évolutions sont obtenues', () => {
    expect(uselessReason(stone, ctx(['pierre'], ['a', 'b']))).toEqual({ kind: 'evolution' })
    expect(uselessReason(stone, ctx(['pierre'], ['a']))).toBeNull()
    expect(uselessReason(stone, {
      ...ctx(['pierre'], ['a']),
      evolutionTargets: new Map(),
    })).toBeNull()
  })
})

describe('barème des dons', () => {
  const cheap: Item = {
    id: 'c',
    name: 'c' as any,
    description: 'c' as any,
    price: 100,
  }
  const mid: Item = {
    id: 'm',
    name: 'm' as any,
    description: 'm' as any,
    price: 5000,
  }
  const empty = {
    hour: 10,
    hourPoints: 0,
    day: 0,
    counts: {},
    wantedWindow: 0,
    wantedClaimed: [],
  }

  it('rendements décroissants par objet et par jour', () => {
    expect(dailyMultiplier(0)).toBe(1)
    expect(dailyMultiplier(5)).toBe(0.4)
    expect(dailyMultiplier(20)).toBe(0.1)
    expect(dailyMultiplier(1000)).toBe(0.02)
  })

  it('un million de potions bon marché rapporte au plus le plafond horaire', () => {
    const q = quoteDonation([
      { item: cheap, qty: 1_000_000 },
    ], empty, [], 10)
    expect(q.points).toBe(HOURLY_CAP)
    expect(q.lost).toBeGreaterThan(0)
  })

  it('le plafond tient compte de l\'heure déjà gagnée et repart à l\'heure suivante', () => {
    const st = { ...empty, hourPoints: HOURLY_CAP - 2 }
    expect(quoteDonation([
      { item: mid, qty: 5 },
    ], st, [], 10).points).toBe(2)
    expect(quoteDonation([
      { item: mid, qty: 1 },
    ], st, [], 11).points).toBe(12)
  })

  it('les doublons du jour rapportent moins, le lendemain remet à zéro', () => {
    const st = {
      ...empty,
      day: 0,
      counts: { m: 5 },
    }
    expect(quoteDonation([
      { item: mid, qty: 1 },
    ], st, [], 10).points).toBe(5)
    expect(quoteDonation([
      { item: mid, qty: 1 },
    ], st, [], 30).points).toBe(12)
  })

  it('les objets recherchés sont stables, plausibles et donnent un bonus hors plafond', () => {
    const pool: Item[] = ['a', 'b', 'c', 'd', 'e'].map(id => ({
      id,
      name: id as any,
      description: id as any,
      price: 500,
    }) as Item)
    const w1 = buildWanted(7, pool)
    expect(buildWanted(7, pool)).toEqual(w1)
    expect(new Set(w1.map(w => w.itemId)).size).toBe(w1.length)
    expect(w1.length).toBe(3)
    expect(buildWanted(8, pool)).not.toEqual(w1)
    const evo = {
      id: 'e',
      name: 'e' as any,
      description: 'e' as any,
      price: 10,
      currency: 'shlagidiamond',
      type: 'evolution',
    } as Item
    const pur = {
      id: 'p',
      name: 'p' as any,
      description: 'p' as any,
      price: 10,
      currency: 'shlagpur',
    } as Item
    expect(buildWanted(1, [evo, pur])).toEqual([])
    const item = pool.find(p => p.id === w1[0].itemId)!
    const full = { ...empty, hourPoints: HOURLY_CAP }
    const q = quoteDonation([
      { item, qty: w1[0].qty },
    ], full, w1, 10)
    expect(q.points).toBe(w1[0].bonus)
    expect(q.claimed).toEqual([0])
    expect(quoteDonation([
      { item, qty: w1[0].qty - 1 },
    ], full, w1, 10).bonus).toBe(0)
    expect(quoteDonation([
      { item, qty: w1[0].qty },
    ], full, w1.map(w => ({ ...w, claimed: true })), 10).bonus).toBe(0)
  })
})

describe('paliers calés sur le joueur', () => {
  const mk = (id: string, price: number): Item => ({
    id,
    name: id as any,
    description: id as any,
    price,
  })
  const catalog = [
    mk('potion', 100),
    mk('super-potion', 1000),
    mk('hyper-potion', 10000),
    mk('attack-potion', 60),
    mk('super-attack-potion', 600),
    mk('hyper-attack-potion', 65000),
    mk('briquet', 25),
  ]

  it('ne garde que le palier débloqué de chaque famille', () => {
    const ids = tierCatalog(catalog, { heal: 1, attack: 2 }).map(i => i.id)
    expect(ids).toEqual(['super-potion', 'hyper-attack-potion', 'briquet'])
  })

  it('reste au palier normal sans rien de débloqué', () => {
    const ids = tierCatalog(catalog, { heal: -1 }).map(i => i.id)
    expect(ids).toContain('potion')
    expect(ids).not.toContain('super-potion')
    expect(ids).toContain('attack-potion')
  })
})

describe('arrivages', () => {
  it('ouvrent un par un avec les niveaux 1 à 4, jamais au niveau 0', () => {
    expect(emmosuceSpecials.some(s => specialOpen(s, 0))).toBe(false)
    for (const lvl of [1, 2, 3, 4])
      expect(emmosuceSpecials.some(s => s.level === lvl)).toBe(true)
    expect(emmosuceSpecials.filter(s => specialOpen(s, 2)).every(s => s.level <= 2)).toBe(true)
  })

  it('prix : victoires avec plancher, actions au cours moins 2 %', () => {
    const pur = emmosuceSpecials.find(s => s.id === 'pur100')!
    expect(specialPrice(pur, 1, 100)).toBe(3000)
    expect(specialPrice(pur, 65536, 100)).toBe(60 * 65536)
    const shares = emmosuceSpecials.find(s => s.id === 'shares100')!
    expect(specialPrice(shares, 1, 100)).toBe(9800)
  })

  it('pack d\'œufs : psy garantis, total exact, pas de psy en plus', () => {
    const pack = rollEggPack(20, 2, () => 0.5)
    expect(Object.values(pack).reduce((a, b) => a + b, 0)).toBe(20)
    expect(pack['oeuf-psy']).toBe(2)
    expect(Object.keys(rollEggPack(3, 0))).not.toContain('oeuf-psy')
  })
})

describe('points à l\'achat', () => {
  it('rapporte le tiers d\'un don et garde le reste', () => {
    expect(buyPoints(1, 0, 40)).toEqual({ points: 0, thirds: 1 })
    expect(buyPoints(1, 2, 40)).toEqual({ points: 1, thirds: 0 })
    expect(buyPoints(12, 0, 40)).toEqual({ points: 4, thirds: 0 })
  })
  it('respecte le plafond horaire', () => {
    expect(buyPoints(300, 0, 5).points).toBe(5)
    expect(buyPoints(300, 0, -3).points).toBe(0)
  })
  it('déduit du don les points déjà touchés à l\'achat', () => {
    const item = allItems.find(i => i.id === 'super-potion')!
    const state = {
      hour: 0,
      hourPoints: 0,
      day: 0,
      counts: {},
      wantedWindow: 0,
      wantedClaimed: [],
    }
    const plain = quoteDonation([
      { item, qty: 3 },
    ], state, [], 1).points
    const bought = quoteDonation([
      { item, qty: 3 },
    ], {
      ...state,
      credit: { 'super-potion': 1 },
    }, [], 1).points
    expect(bought).toBe(plain - 1)
  })
})
