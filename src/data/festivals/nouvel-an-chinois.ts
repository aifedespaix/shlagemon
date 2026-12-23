import type { Festival } from '~/type/festival'
import { addDays, lunarNewYear } from '~/utils/festivalDates'

/** Zodiaque lunaire, dans l'ordre à partir de l'année du Rat (2020). */
const ANIMALS = [
  'rat',
  'ox',
  'tiger',
  'rabbit',
  'dragon',
  'snake',
  'horse',
  'goat',
  'monkey',
  'rooster',
  'dog',
  'pig',
] as const

export const nouvelAnChinois: Festival = {
  id: 'nouvel-an-chinois',
  dates: (year) => {
    const start = lunarNewYear(year)
    return start && [
      addDays(start, -1),
      addDays(start, 14),
    ]
  },
  nameKey: year => `years.${ANIMALS[(year - 2020) % ANIMALS.length]}`,
  icon: 'i-mdi:firework',
  accent: '#d63031',
  bonus: { dollars: 1.5 },
  quests: [
    {
      id: 'petards',
      stat: 'wins',
      min: 200,
      box: 'normal',
    },
    {
      id: 'porteurs',
      stat: 'captures',
      min: 20,
      box: 'normal',
    },
    {
      id: 'dragon',
      stat: 'jackpot',
      min: 3,
      box: 'rare',
    },
    {
      id: 'portee',
      stat: 'hatch',
      min: 3,
      box: 'rare',
    },
  ],
  reward: 'red-envelope',
  chest: {
    tier: 'epic',
    extras: [
      {
        kind: 'currency',
        currency: 'shlagidolar',
        qty: 8888,
        rarity: 2,
      },
    ],
  },
  decor: () => import('~/components/festival/decor/NouvelAnChinois.vue').then(m => m.default),
}
