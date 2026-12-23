/** Le journal télé de Caillou : il commente ce que le joueur vient de faire. */
export interface TvFacts {
  kings: number
  captures: number
  shiny: number
  burnouts: number
  casinoLosses: number
  fleeing: number
  badges: number
  anomaly: boolean
  bossDefeated: boolean
}

const rules: [string, (f: TvFacts) => boolean][] = [
  [
    'boss',
    f => f.bossDefeated,
  ],
  [
    'anomaly',
    f => f.anomaly && !f.bossDefeated,
  ],
  [
    'allKings',
    f => f.kings >= 20,
  ],
  [
    'kings',
    f => f.kings >= 3 && f.kings < 20,
  ],
  [
    'badges',
    f => f.badges >= 2,
  ],
  [
    'shiny',
    f => f.shiny >= 1,
  ],
  [
    'manyCaptures',
    f => f.captures >= 500,
  ],
  [
    'captures',
    f => f.captures >= 20 && f.captures < 500,
  ],
  [
    'burnout',
    f => f.burnouts >= 1,
  ],
  [
    'casino',
    f => f.casinoLosses >= 5,
  ],
  [
    'fleeing',
    f => f.fleeing >= 1,
  ],
]

/** Toujours au moins la météo du canapé. */
export function tvHeadlines(facts: TvFacts): string[] {
  const out = rules.filter(([, ok]) => ok(facts)).map(([id]) => id)
  return out.length
    ? out
    : ['quiet']
}
