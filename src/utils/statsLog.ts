/**
 * Formes des relevés de l'écran de statistiques. Tout est borné : jours gardés,
 * 24 heures, une poignée de catégories, au plus une entrée par titre.
 */
export const MAX_STAT_DAYS = 60

export const MONEY_KINDS = [
  'combat',
  'bourse',
  'sales',
  'shop',
  'casino',
  'care',
  'games',
  'bar',
  'nightclub',
  'other',
] as const
export type MoneyKind = typeof MONEY_KINDS[number]

export const CASINO_GAMES = [
  'slots',
  'roulette',
  'blackjack',
  'tarot',
  'poker',
] as const
export type CasinoGame = typeof CASINO_GAMES[number]

export interface DayStat {
  /** Jour local `YYYY-MM-DD`. */
  d: string
  /** Secondes jouées. */
  sec: number
  /** Espèces possédées au dernier relevé. */
  species: number
  earned: number
  wins: number
}

/** Le relevé du jour, ajouté au besoin ; les plus anciens sont oubliés. */
export function dayEntry(days: DayStat[], d: string, species: number): DayStat {
  const last = days.at(-1)
  if (last?.d === d)
    return last
  days.push({
    d,
    sec: 0,
    species,
    earned: 0,
    wins: 0,
  })
  if (days.length > MAX_STAT_DAYS)
    days.splice(0, days.length - MAX_STAT_DAYS)
  return days.at(-1)!
}

/** Les `count` derniers jours calendaires, jours sans jeu compris. */
export function lastDays(days: readonly DayStat[], count: number, now: number, key: (at: number) => string): { d: string, sec: number }[] {
  const byDay = new Map(days.map(day => [day.d, day.sec]))
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(now)
    date.setDate(date.getDate() - (count - 1 - i))
    const d = key(date.getTime())
    return { d, sec: byDay.get(d) ?? 0 }
  })
}

export type TrainerNoun = 'gambler' | 'trader' | 'breeder' | 'gamer' | 'hunter' | 'trainer'
export type TrainerMood = 'night' | 'frantic' | 'methodical'

/** Surnom de la carte de dresseur : l'habitude la plus marquée, et une humeur. */
export function trainerTitle(facts: {
  wagered: number
  invested: number
  breedings: number
  gameWins: number
  shinies: number
  clicks: number
  fights: number
  hours: readonly number[]
}): { noun: TrainerNoun, mood: TrainerMood } {
  const scores: [TrainerNoun, number][] = [
    ['gambler', facts.wagered / 50_000],
    ['trader', facts.invested / 500_000],
    ['breeder', facts.breedings / 30],
    ['gamer', facts.gameWins / 60],
    ['hunter', facts.shinies / 20],
  ]
  const [noun, score] = scores.sort((a, b) => b[1] - a[1])[0]
  const total = facts.hours.reduce((sum, v) => sum + v, 0)
  const night = facts.hours.reduce((sum, v, h) => sum + (h >= 22 || h < 5
    ? v
    : 0), 0)
  const mood: TrainerMood = total && night / total > 0.35
    ? 'night'
    : facts.fights && facts.clicks / facts.fights > 8
      ? 'frantic'
      : 'methodical'
  return {
    noun: score >= 1
      ? noun
      : 'trainer',
    mood,
  }
}
