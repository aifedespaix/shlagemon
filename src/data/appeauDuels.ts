import type { BaseShlagemon, DexShlagemon } from '~/type/shlagemon'
import { allShlagemons } from '~/data/shlagemons'
import { applyCurrentStats, applyStats, createDexShlagemon } from '~/utils/dexFactory'
import { seededRng } from '~/utils/genes'
import { appeaux } from './appeaux'

/**
 * Le duel qui clôt chaque suite d'appeau : trois Shlagémons de Zemmerde contre
 * trois cartes prêtées parmi dix. Les équipes sont les mêmes à chaque essai
 * (on apprend) et la rareté aussi ; les cartes prêtées diffèrent en niveau, PV,
 * attaque et défense.
 */
export type DuelRule = 'none' | 'fog' | 'half' | 'austerity'

export type DuelItem = 'potion' | 'attack' | 'defense' | 'vitamins' | 'sleep' | 'revive'

export const DUEL_ITEMS: { id: DuelItem, icon: string }[] = [
  { id: 'potion', icon: 'i-mdi:bottle-tonic-plus' },
  { id: 'attack', icon: 'i-mdi:sword' },
  { id: 'defense', icon: 'i-mdi:shield' },
  { id: 'vitamins', icon: 'i-mdi:pill' },
  { id: 'sleep', icon: 'i-mdi:sleep' },
  { id: 'revive', icon: 'i-mdi:heart-pulse' },
]

const RULES: DuelRule[] = ['none', 'fog', 'half', 'austerity']

export function duelRule(index: number): DuelRule {
  return RULES[index % RULES.length]
}

export const DECK_SIZE = 10
export const TEAM_SIZE = 3
/** Zemmerde triche, et de plus en plus : de +4 % au premier duel à +24 % au dernier. */
export function foeEdge(index: number): number {
  return 1.04 + index * 0.022
}
const DUEL_RARITY = 50

/** Ce qui distingue une carte prêtée : écart de niveau, puis PV, attaque et défense en %. */
export interface DuelProfile {
  lvl: number
  hp: number
  attack: number
  defense: number
}

/** Dix tempéraments pour dix cartes : chacun gagne quelque chose et, souvent, le paie. */
export const DUEL_PROFILES: DuelProfile[] = [
  { lvl: 5, hp: 0, attack: 0, defense: 0 },
  {
    lvl: 3,
    hp: 10,
    attack: -15,
    defense: 0,
  },
  {
    lvl: 0,
    hp: -20,
    attack: 35,
    defense: 0,
  },
  {
    lvl: 0,
    hp: 40,
    attack: -20,
    defense: 0,
  },
  {
    lvl: 0,
    hp: 0,
    attack: -15,
    defense: 60,
  },
  {
    lvl: 0,
    hp: -30,
    attack: 55,
    defense: -25,
  },
  { lvl: 0, hp: 0, attack: 0, defense: 0 },
  {
    lvl: -3,
    hp: 30,
    attack: 0,
    defense: 25,
  },
  {
    lvl: -5,
    hp: 0,
    attack: 30,
    defense: 0,
  },
  {
    lvl: -3,
    hp: -10,
    attack: 0,
    defense: 0,
  },
]

function shuffle<T>(list: T[], rng: () => number): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Les espèces du duel : l'équipe adverse, puis le paquet avec au moins une parade par adversaire. */
export function duelSpecies(index: number): { foes: BaseShlagemon[], deck: BaseShlagemon[] } {
  const rng = seededRng(`appeau-duel-${appeaux[index]?.id ?? index}`)
  const pool = shuffle(
    allShlagemons
      .filter(m => m.speciality !== 'legendary' && m.speciality !== 'unique' && m.id !== 'wem')
      .sort((a, b) => a.id.localeCompare(b.id)),
    rng,
  )
  const foes: BaseShlagemon[] = []
  for (const mon of pool) {
    if (foes.length < TEAM_SIZE && !foes.some(f => f.types[0].id === mon.types[0].id))
      foes.push(mon)
  }
  const rest = pool.filter(m => !foes.includes(m))
  const deck: BaseShlagemon[] = []
  for (const foe of foes) {
    const weak = foe.types.flatMap(type => type.weakness)
    const counter = rest.find(m => !deck.includes(m) && weak.includes(m.types[0].id))
    if (counter)
      deck.push(counter)
  }
  for (const mon of rest) {
    if (deck.length < DECK_SIZE && !deck.includes(mon))
      deck.push(mon)
  }
  return { foes, deck }
}

/**
 * Les cartes à choisir, chacune avec son tempérament. Comme les espèces, il est
 * fixé par le duel : on apprend d'un essai à l'autre.
 */
export function duelDeck(index: number, level: number): DexShlagemon[] {
  const profiles = shuffle(DUEL_PROFILES, seededRng(`appeau-profiles-${appeaux[index]?.id ?? index}`))
  return duelSpecies(index).deck.map((base, i) => duelMon(base, level, 1, profiles[i]))
}

/** Une carte prêtée : sans gènes, sans objet, hors du Shlagédex. */
export function duelMon(base: BaseShlagemon, level: number, edge = 1, profile?: DuelProfile): DexShlagemon {
  const mon = createDexShlagemon(base, false, level, DUEL_RARITY, DUEL_RARITY)
  mon.id = `lent-${mon.id}`
  mon.genes = { hp: 0, attack: 0, defense: 0 }
  applyStats(mon)
  applyCurrentStats(mon)
  mon.attack = Math.round(mon.attack * edge)
  mon.defense = Math.round(mon.defense * edge)
  if (profile) {
    mon.lvl = Math.max(1, level + profile.lvl)
    applyCurrentStats(mon)
    mon.hp = Math.round(mon.hp * (1 + profile.hp / 100))
    mon.hpCurrent = mon.hp
    mon.attack = Math.round(mon.attack * edge * (1 + profile.attack / 100))
    mon.defense = Math.round(mon.defense * edge * (1 + profile.defense / 100))
  }
  return mon
}
