import type { Festival } from '~/type/festival'
import { day } from '~/utils/festivalDates'

export const ete: Festival = {
  id: 'ete',
  dates: year => [
    day(year, 7, 1),
    day(year, 8, 31),
  ],
  icon: 'i-mdi:white-balance-sunny',
  accent: '#e1a100',
  bonus: { xp: 1.2, dollars: 1.2 },
  // Deux séries sur les mêmes compteurs : la seconde prolonge la première (seuils cumulés).
  quests: [
    {
      id: 'mouettes',
      stat: 'wins',
      min: 500,
      box: 'normal',
    },
    {
      id: 'epuisette',
      stat: 'captures',
      min: 40,
      box: 'normal',
    },
    {
      id: 'parasol',
      stat: 'rest',
      min: 3,
      box: 'normal',
    },
    {
      id: 'dunes',
      stat: 'expedition',
      min: 1,
      box: 'normal',
    },
    {
      id: 'glaces',
      stat: 'box',
      min: 8,
      box: 'rare',
    },
    {
      id: 'surf',
      stat: 'wins',
      min: 1000,
      box: 'rare',
    },
    {
      id: 'peche',
      stat: 'captures',
      min: 80,
      box: 'rare',
    },
    {
      id: 'coups',
      stat: 'rest',
      min: 10,
      box: 'normal',
    },
    {
      id: 'large',
      stat: 'expedition',
      min: 3,
      box: 'rare',
    },
    {
      id: 'glaciere',
      stat: 'box',
      min: 20,
      box: 'epic',
    },
  ],
  reward: 'duck-float',
  chest: {
    tier: 'legendary',
    extras: [
      {
        kind: 'item',
        id: 'master-shlag',
        qty: 1,
        rarity: 3,
      },
    ],
  },
  decor: () => import('~/components/festival/decor/Ete.vue').then(m => m.default),
}
