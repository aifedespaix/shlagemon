/** Salles du casino de Paume et mise minimale pour s'y asseoir. */
export type CasinoRoom = 'hall' | 'counter' | 'boxes' | 'roulette' | 'slots' | 'blackjack' | 'tarot' | 'poker'

export const GAME_ROOMS: readonly CasinoRoom[] = [
  'roulette',
  'slots',
  'blackjack',
  'tarot',
  'poker',
]

export const ROOM_MIN_CHIPS: Partial<Record<CasinoRoom, number>> = {
  roulette: 1,
  slots: 5,
  blackjack: 5,
  tarot: 20,
  poker: 20,
}
