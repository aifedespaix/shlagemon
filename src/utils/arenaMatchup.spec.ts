import type { DexShlagemon } from '~/type/shlagemon'
import { describe, expect, it } from 'vitest'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { matchupKind, pickBestTeam, sortByAdvantage } from './arenaMatchup'

function mon(id: string, types: (keyof typeof shlagemonTypes)[], lvl = 10, stat = 50): DexShlagemon {
  return {
    id,
    base: {
      id,
      name: id,
      description: '',
      types: types.map(t => shlagemonTypes[t]),
      speciality: 'evolution0',
    },
    lvl,
    hp: stat,
    attack: stat,
  } as unknown as DexShlagemon
}

describe('arenaMatchup', () => {
  it('annonce un avantage quand le type bat celui de l\'adversaire', () => {
    expect(matchupKind(mon('a', ['eau']), mon('f', ['feu']))).toBe('good')
    expect(matchupKind(mon('a', ['feu']), mon('f', ['eau']))).toBe('bad')
  })

  it('reste neutre à types identiques', () => {
    expect(matchupKind(mon('a', ['normal']), mon('f', ['normal']))).toBe('even')
  })

  it('place chaque Shlagémon face à l\'adversaire qu\'il bat', () => {
    const foes = [
      mon('foe-feu', ['feu']),
      mon('foe-eau', ['eau']),
    ]
    const team = [
      mon('feu', ['feu']),
      mon('eau', ['eau']),
    ]
    expect(pickBestTeam(team, foes)).toEqual(['eau', 'feu'])
  })

  it('n\'utilise jamais deux fois le même et laisse des trous si l\'équipe manque', () => {
    const foes = [
      mon('f1', ['feu']),
      mon('f2', ['feu']),
      mon('f3', ['feu']),
    ]
    const picked = pickBestTeam([
      mon('eau', ['eau']),
    ], foes)
    expect(picked.filter(Boolean)).toEqual(['eau'])
    expect(picked).toHaveLength(3)
  })
})

describe('sortByAdvantage', () => {
  it('met en tête le Shlagémon qui bat l\'adversaire, sans muter la liste', () => {
    const foe = mon('foe', ['feu'])
    const list = [
      mon('feu', ['feu']),
      mon('plante', ['plante']),
      mon('eau', ['eau']),
    ]
    expect(sortByAdvantage(list, foe).map(m => m.id)[0]).toBe('eau')
    expect(list.map(m => m.id)).toEqual(['feu', 'plante', 'eau'])
  })
})
