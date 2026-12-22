import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { carapouffe } from '~/data/shlagemons/carapouffe'
import { useShlagedexStore } from '~/stores/shlagedex'
import { applyCurrentStats, createDexShlagemon } from './dexFactory'
import { assignLegacyGenes, GENE_STATS, mergeGenes, rollGenes } from './genes'

describe('tirage individuel', () => {
  it('reste entre −5 et +5 %', () => {
    expect(rollGenes(() => 0)).toEqual({ hp: -5, attack: -5, defense: -5 })
    expect(rollGenes(() => 0.999999)).toEqual({ hp: 5, attack: 5, defense: 5 })
  })

  it('décale les stats du Shlagémon', () => {
    const mon = createDexShlagemon(carapouffe, false, 100, 100, 100)
    mon.genes = { hp: 0, attack: 0, defense: 0 }
    applyCurrentStats(mon)
    const flat = { hp: mon.hp, attack: mon.attack, defense: mon.defense }
    mon.genes = { hp: 5, attack: -5, defense: 5 }
    applyCurrentStats(mon)
    expect(mon.hp).toBeGreaterThan(flat.hp)
    expect(mon.attack).toBeLessThan(flat.attack)
    expect(mon.defense).toBeGreaterThan(flat.defense)
  })

  it('les anciens Shlagémons le reçoivent une seule fois, toujours le même', () => {
    const mon = createDexShlagemon(carapouffe, false, 100, 100, 100)
    delete mon.genes
    applyCurrentStats(mon)
    mon.hpCurrent = Math.round(mon.hp / 2)
    const reloaded = { ...mon }
    assignLegacyGenes(mon)
    assignLegacyGenes(reloaded)
    expect(reloaded.genes).toEqual(mon.genes)
    expect(mon.hpCurrent / mon.hp).toBeCloseTo(0.5, 2)
    const once = { ...mon }
    assignLegacyGenes(mon)
    expect(mon).toEqual(once)
  })

  it('un doublon garde la meilleure valeur de chaque stat, même au maximum', () => {
    setActivePinia(createPinia())
    const dex = useShlagedexStore()
    const first = createDexShlagemon(carapouffe, false, 10, 100, 100)
    first.genes = { hp: 3, attack: -4, defense: 0 }
    const mine = dex.captureEnemy(first)
    const second = createDexShlagemon(carapouffe, false, 5, 10, 10)
    second.genes = { hp: -2, attack: 4, defense: 0 }
    dex.captureEnemy(second)
    expect(mine.genes).toEqual({ hp: 3, attack: 4, defense: 0 })
    expect(mine.rarity).toBe(100)
  })

  it('mergeGenes ne signale que les progrès', () => {
    const mon = createDexShlagemon(carapouffe)
    mon.genes = { hp: 5, attack: 5, defense: 5 }
    expect(mergeGenes(mon, {
      genes: { hp: -5, attack: 5, defense: 0 },
    })).toEqual([])
    mon.genes = { hp: -5, attack: -5, defense: -5 }
    expect(mergeGenes(mon, {
      genes: { hp: 0, attack: 0, defense: 0 },
    })).toEqual([...GENE_STATS])
  })
})
