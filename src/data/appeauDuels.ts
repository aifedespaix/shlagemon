import type { BaseShlagemon, DexShlagemon } from '~/type/shlagemon'
import { allShlagemons } from '~/data/shlagemons'
import { applyCurrentStats, applyStats, createDexShlagemon } from '~/utils/dexFactory'
import { seededRng } from '~/utils/genes'
import { appeaux } from './appeaux'

/**
 * Le duel qui clôt chaque suite d'appeau : trois Shlagémons de Zemmerde contre
 * trois cartes prêtées parmi dix. Les équipes sont les mêmes à chaque essai
 * (on apprend), tout le monde a le même niveau et la même rareté.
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
/** Zemmerde triche, et de plus en plus : de +2 % au premier duel à +20 % au dernier. */
export function foeEdge(index: number): number {
  return 1.02 + index * 0.02
}
const DUEL_RARITY = 50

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

/** Une carte prêtée : sans gènes, sans objet, hors du Shlagédex. */
export function duelMon(base: BaseShlagemon, level: number, edge = 1): DexShlagemon {
  const mon = createDexShlagemon(base, false, level, DUEL_RARITY, DUEL_RARITY)
  mon.id = `lent-${mon.id}`
  mon.genes = { hp: 0, attack: 0, defense: 0 }
  applyStats(mon)
  applyCurrentStats(mon)
  mon.attack = Math.round(mon.attack * edge)
  mon.defense = Math.round(mon.defense * edge)
  return mon
}
