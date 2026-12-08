import type { DexShlagemon } from '~/type/shlagemon'
import { describe, expect, it } from 'vitest'
import { shlagemonTypes } from '~/data/shlagemons-type'
import { attackMultiplier, duelScore, isLevelTooLow, matchupKind, minLevelFor, pickBestTeam, sortByAdvantage } from './arenaMatchup'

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
    defense: stat,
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

describe('règle d\'écart de niveau', () => {
  it('refuse seulement un écart strictement supérieur à 5', () => {
    const foe = mon('foe', ['normal'], 20)
    expect(minLevelFor(foe)).toBe(15)
    expect(isLevelTooLow(mon('a', ['normal'], 15), foe)).toBe(false)
    expect(isLevelTooLow(mon('b', ['normal'], 14), foe)).toBe(true)
    expect(isLevelTooLow(mon('c', ['normal'], 30), foe)).toBe(false)
  })

  it('l\'Auto exclut les Shlagémon trop faibles même avec le type opposé', () => {
    const foe = mon('foe', ['feu'], 30, 100)
    const faible = mon('eau-faible', ['eau'], 10, 30)
    const fort = mon('normal-fort', ['normal'], 30, 100)
    expect(pickBestTeam([faible, fort], [foe])).toEqual(['normal-fort'])
  })

  it('laisse le rang vide si personne de valide, sans bloquer les autres', () => {
    const foes = [
      mon('f1', ['feu'], 40, 100),
      mon('f2', ['feu'], 10, 30),
    ]
    const team = [
      mon('a', ['eau'], 10, 30),
    ]
    expect(pickBestTeam(team, foes)).toEqual([null, 'a'])
  })

  it('range les trop faibles en fin de liste triée', () => {
    const foe = mon('foe', ['feu'], 30, 100)
    const list = [
      mon('eau-faible', ['eau'], 5, 20),
      mon('normal', ['normal'], 28, 90),
    ]
    expect(sortByAdvantage(list, foe).map(m => m.id)).toEqual(['normal', 'eau-faible'])
  })

  it('utilise le niveau réel de la cible en Défi', () => {
    const foeDefi = mon('foe', ['normal'], 26)
    expect(isLevelTooLow(mon('a', ['normal'], 20), foeDefi)).toBe(true)
    expect(isLevelTooLow(mon('a', ['normal'], 21), foeDefi)).toBe(false)
  })
})

describe('calcul des duels', () => {
  it('multiplie les facteurs des deux types du défenseur (résistance contre faiblesse)', () => {
    // sol résiste à électrique (x0.5), eau y est faible (x1.5) : 0,75 au total
    const foe = mon('foe', ['sol', 'eau'])
    expect(attackMultiplier(mon('elec', ['electrique']), foe)).toBeCloseTo(0.75)
    // plante frappe sol et eau en faiblesse : x2,25
    expect(attackMultiplier(mon('plante', ['plante']), foe)).toBeCloseTo(2.25)
  })

  it('moyenne les types de l\'attaquant, qui alternent en combat', () => {
    const foe = mon('foe', ['sol'])
    // la moyenne des multiplicateurs de chaque type
    const a = attackMultiplier(mon('p', ['plante']), foe)
    const b = attackMultiplier(mon('e', ['electrique']), foe)
    expect(attackMultiplier(mon('pe', ['plante', 'electrique']), foe)).toBeCloseTo((a + b) / 2)
  })

  it('un niveau plus haut peut compenser un type défavorable', () => {
    const foe = mon('foe', ['feu'], 20, 50)
    const eauFaible = mon('eau', ['eau'], 15, 40)
    const plantePuissante = mon('plante', ['plante'], 40, 400)
    expect(duelScore(plantePuissante, foe)).toBeGreaterThan(duelScore(eauFaible, foe))
  })

  it('choisit la combinaison globalement optimale, pas le premier choix glouton', () => {
    // Deux cibles feu et eau ; le Shlagémon eau est le meilleur contre feu,
    // mais il est encore plus utile face à... lui-même n'est pas fort : on vérifie l'optimum.
    const foes = [
      mon('feu', ['feu'], 20, 60),
      mon('plante', ['plante'], 20, 60),
    ]
    const team = [
      mon('eau', ['eau'], 20, 60),
      mon('feu-a', ['feu'], 20, 60),
    ]
    // eau bat feu mais perd face à plante ; feu bat plante.
    expect(pickBestTeam(team, foes)).toEqual(['eau', 'feu-a'])
  })

  it('n\'utilise jamais deux fois le même Shlagémon et reste déterministe sur égalité', () => {
    const foes = [
      mon('f1', ['normal']),
      mon('f2', ['normal']),
    ]
    const team = [
      mon('b', ['normal']),
      mon('a', ['normal']),
    ]
    const first = pickBestTeam(team, foes)
    expect(new Set(first).size).toBe(2)
    expect(pickBestTeam([...team].reverse(), foes)).toEqual(first)
  })
})
