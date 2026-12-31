import type { LootContext } from '~/type/lootbox'
import { describe, expect, it } from 'vitest'
import { lootTiers } from '~/data/lootbox/tiers'
import { dollarsPerWin, freshLootContext } from './lootEconomy'
import { floorIndexes } from './lootFloor'
import { buildLootPool } from './lootPools'
import { rollBox } from './lootRoll'

function ctx(over: Partial<LootContext> = {}): LootContext {
  return {
    ...freshLootContext,
    ...over,
  }
}
function items(r: 0 | 1 | 2 | 3, c: LootContext) {
  return buildLootPool(r, c).flatMap(e => e.kind === 'item'
    ? [...e.ids]
    : [])
}

describe('buildLootPool', () => {
  it('le palier des objets courants suit le joueur, pas la rareté', () => {
    const hyper = ctx({
      floors: floorIndexes(['hyper-potion', 'hyper-shlageball']),
    })
    for (const r of [0, 1, 2] as const) {
      expect(items(r, hyper)).toContain('hyper-potion')
      expect(items(r, hyper)).not.toContain('potion')
      expect(items(r, hyper)).not.toContain('super-potion')
    }
    expect(items(0, freshLootContext)).toContain('potion')
    expect(items(2, freshLootContext)).toContain('potion')
  })

  it('une famille jamais vue ne sort pas', () => {
    expect(items(0, freshLootContext)).not.toContain('defense-potion')
    const withDefense = ctx({
      floors: floorIndexes(['super-defense-potion']),
    })
    expect(items(0, withDefense)).toContain('super-defense-potion')
  })

  it('la rareté joue sur la quantité', () => {
    const qty = (r: 0 | 1 | 2) => buildLootPool(r, freshLootContext).find(e => e.kind === 'item' && e.ids[0] === 'potion')!.qty[1]
    expect(qty(1)).toBeGreaterThan(qty(0))
    expect(qty(2)).toBeGreaterThan(qty(1))
  })

  it('les objets forts se donnent en moins grand nombre', () => {
    const low = buildLootPool(0, freshLootContext).find(e => e.kind === 'item' && e.ids[0] === 'shlageball')!
    const high = buildLootPool(0, ctx({
      floors: floorIndexes(['hyper-shlageball']),
    })).find(e => e.kind === 'item' && e.ids[0] === 'hyper-shlageball')!
    expect(high.qty[1]).toBeLessThan(low.qty[1])
  })

  it('les Shlagidollars sont un pourcentage du gain du joueur', () => {
    const money = (c: LootContext, r: 0 | 1 | 2) => buildLootPool(r, c).find(e => e.kind === 'currency' && e.currency === 'shlagidolar')!.qty
    const late = ctx({
      dollarsPerWin: dollarsPerWin(80),
    })
    const early = ctx({
      dollarsPerWin: dollarsPerWin(20),
    })
    expect(money(late, 0)[1]).toBeGreaterThan(money(early, 0)[1] * 1000)
    expect(money(late, 0)[1]).toBeLessThanOrEqual(Math.round(late.dollarsPerWin * 20))
    expect(money(late, 2)[0]).toBeGreaterThan(money(late, 1)[1])
  })

  it('les Shlagpurs n\'existent qu\'avec le laboratoire', () => {
    const has = (c: LootContext) => ([1, 2, 3] as const).some(r => buildLootPool(r, c).some(e => e.kind === 'currency' && e.currency === 'shlagpur'))
    expect(has(freshLootContext)).toBe(false)
    expect(has(ctx({ shlagpurPerMinute: 60 }))).toBe(true)
  })

  it('les Shlagédiamonds suivent la récompense des rois', () => {
    const d = (c: LootContext) => buildLootPool(3, c).find(e => e.kind === 'currency' && e.currency === 'shlagidiamond')!.qty
    expect(d(ctx({ diamondsPerKing: 80 }))[1]).toBeGreaterThan(d(ctx({ diamondsPerKing: 10 }))[1] * 4)
  })

  it('un objet unique déjà possédé ne sort plus', () => {
    expect(items(2, freshLootContext)).toContain('xp-ring')
    expect(items(2, ctx({
      owned: new Set(['xp-ring']),
    }))).not.toContain('xp-ring')
  })

  it('aucune rareté n\'est vide, même au tout début', () => {
    for (const r of [0, 1, 2, 3] as const)
      expect(buildLootPool(r, freshLootContext).length).toBeGreaterThan(0)
    expect(buildLootPool(0, freshLootContext).some(e => e.kind === 'item')).toBe(true)
  })

  it('une boîte ne donne jamais deux fois le même objet unique', () => {
    let seed = 3
    const rng = () => {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    const full = ctx({
      floors: floorIndexes([]),
    })
    for (let i = 0; i < 400; i++) {
      const ids = rollBox(lootTiers.legendary, rng, { epic: 0, legendary: 0 }, full).gifts.flatMap(g => g.kind === 'item' && /ring|amulet/.test(g.id)
        ? [g.id]
        : [])
      expect(new Set(ids).size).toBe(ids.length)
    }
  })
})

describe('master Shlagéballs', () => {
  const master = (r: 0 | 1 | 2 | 3, c: LootContext) => items(r, c).filter(id => id === 'master-shlag').length

  it('épiques au plus, jamais légendaires', () => {
    const mid = ctx({ level: 60 })
    expect([0, 1, 2, 3].map(r => master(r as 0 | 1 | 2 | 3, mid))).toEqual([0, 0, 1, 0])
  })

  it('deviennent courantes en anomalie, avec les soins forts', () => {
    const late = ctx({ level: 100, anomaly: true })
    expect([0, 1, 2, 3].map(r => master(r as 0 | 1 | 2 | 3, late))).toEqual([1, 1, 0, 0])
    expect(items(1, late)).toContain('shlag-pure-potion')
    expect(items(2, late)).not.toContain('shlag-pure-potion')
  })
})

describe('ce que les boîtes hautes réservent', () => {
  const late = ctx({
    level: 100,
    casino: true,
    etronPerWin: 50,
    cosmetics: new Set<string>(),
  })

  it('rien de ce qui s\'achète couramment n\'est légendaire', () => {
    expect(items(3, late)).toEqual(['chromatic-potion'])
  })

  it('un objet d\'évolution ne sort que tant qu\'un Shlagémon en a besoin', () => {
    expect(items(2, late)).not.toContain('ultra-steroide')
    expect(items(2, ctx({
      level: 100,
      evolutions: new Set(['ultra-steroide']),
    }))).toContain('ultra-steroide')
  })

  it('jetons et Étron Coins seulement si le casino et la bourse sont ouverts', () => {
    const coins = (c: LootContext) => buildLootPool(3, c).flatMap(e => e.kind === 'currency'
      ? [e.currency]
      : [])
    expect(coins(late)).toEqual(expect.arrayContaining(['chips', 'etron']))
    expect(coins(freshLootContext)).not.toContain('chips')
    expect(coins(freshLootContext)).not.toContain('etron')
  })

  it('un cosmétique déjà gagné ne ressort pas, et le dos anomalie attend l\'anomalie', () => {
    const ids = (c: LootContext) => buildLootPool(3, c).flatMap(e => e.kind === 'cosmetic'
      ? [...e.ids]
      : [])
    expect(ids(late)).toContain('back-or')
    expect(ids(late)).not.toContain('back-anomalie')
    expect(ids({ ...late, anomaly: true })).toContain('back-anomalie')
    expect(ids({
      ...late,
      cosmetics: new Set(['back-or']),
    })).not.toContain('back-or')
  })

  it('les objets de la chambre attendent qu\'elle soit accessible', () => {
    const ids = (anomaly: boolean) => buildLootPool(3, { ...late, anomaly })
      .flatMap(e => e.kind === 'cosmetic'
        ? [...e.ids]
        : [])
    expect(ids(false)).not.toContain('wall-lingots')
    expect(ids(true)).toContain('wall-lingots')
  })

  it('une boîte légendaire a toujours un cadeau légendaire', () => {
    let seed = 11
    const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let i = 0; i < 200; i++) {
      const { gifts } = rollBox(lootTiers.legendary, rng, { epic: 0, legendary: 0 }, late)
      expect(gifts.at(-1)!.rarity).toBe(3)
      expect(gifts.filter(g => g.kind === 'cosmetic').length).toBeLessThanOrEqual(1)
    }
  })
})

describe('productions de l’Établi', () => {
  const ids = (crafted: string[], owned: string[] = []) => [1, 2, 3].flatMap(rarity =>
    buildLootPool(rarity as 1 | 2 | 3, {
      ...freshLootContext,
      owned: new Set(owned),
      crafted: new Set(crafted),
    })
      .flatMap(e => (e.kind === 'item'
        ? e.ids
        : [])),
  )

  it('ne tombent qu’une fois fabriquées', () => {
    expect(ids([])).not.toContain('throw-grenade')
    expect(ids([])).not.toContain('cofounder-bat')
    expect(ids(['throw-grenade', 'cofounder-bat'])).toEqual(expect.arrayContaining(['throw-grenade', 'cofounder-bat']))
    expect(ids(['throw-grenade'])).not.toContain('throw-lid')
  })

  it('le matos déjà possédé n’est pas redonné', () => {
    expect(ids(['cofounder-bat'], ['cofounder-bat'])).not.toContain('cofounder-bat')
  })
})
