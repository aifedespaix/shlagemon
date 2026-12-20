import type { Character } from '~/type/character'
import { balkanaille } from '~/data/bar/regulars'
import { donaldTrompe } from '~/data/characters/donald-trompe'
import { elizabethHomeless } from '~/data/characters/elizabeth-homeless'
import { glandhi } from '~/data/characters/glandhi'
import { labbeBiere } from '~/data/characters/labbe-biere'
import { marcon } from '~/data/characters/marcon'
import { marineLahaine } from '~/data/characters/marine-lahaine'
import { vladimirPutain } from '~/data/characters/vladimir-putain'

/** Personnages du casino qu'on affronte au tarot et au poker (tirés au sort à chaque table). */
export type CasinoStyle = 'serre' | 'agressif' | 'bluffeur' | 'joueur'

export interface CasinoOpponent {
  id: string
  character: Character
  style: CasinoStyle
}

export const CASINO_OPPONENTS: readonly CasinoOpponent[] = [
  { id: 'marcon', character: marcon, style: 'agressif' },
  { id: 'donald-trompe', character: donaldTrompe, style: 'bluffeur' },
  { id: 'vladimir-putain', character: vladimirPutain, style: 'agressif' },
  { id: 'marine-lahaine', character: marineLahaine, style: 'serre' },
  { id: 'glandhi', character: glandhi, style: 'serre' },
  { id: 'labbe-biere', character: labbeBiere, style: 'joueur' },
  { id: 'patrick-balkanaille', character: balkanaille, style: 'bluffeur' },
  { id: 'elizabeth-homeless', character: elizabethHomeless, style: 'joueur' },
] as const

export function opponentById(id: string): CasinoOpponent {
  return CASINO_OPPONENTS.find(o => o.id === id) ?? CASINO_OPPONENTS[0]
}

/** Tire `n` adversaires distincts. */
export function drawOpponents(n: number, rng: () => number = Math.random, exclude: readonly string[] = []): string[] {
  const pool = CASINO_OPPONENTS.map(o => o.id).filter(id => !exclude.includes(id))
  const out: string[] = []
  while (out.length < n && pool.length) {
    const i = Math.floor(rng() * pool.length)
    out.push(pool.splice(i, 1)[0])
  }
  return out
}
