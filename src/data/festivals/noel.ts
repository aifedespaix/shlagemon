import type { Festival } from '~/type/festival'
import { day } from '~/utils/festivalDates'

export const noel: Festival = {
  id: 'noel',
  dates: year => [
    day(year, 12, 1),
    day(year, 12, 30),
  ],
  icon: 'i-mdi:pine-tree',
  accent: '#c0392b',
  bonus: { dollars: 1.25, xp: 1.2, shiny: 1.5 },
  quests: [
    {
      id: 'courses',
      stat: 'wins',
      min: 100,
      box: 'normal',
    },
    {
      id: 'liste',
      stat: 'captures',
      min: 15,
      box: 'normal',
    },
    {
      id: 'dinde',
      stat: 'hatch',
      min: 3,
      box: 'rare',
    },
    {
      id: 'sieste',
      stat: 'rest',
      min: 1,
      box: 'normal',
    },
    {
      id: 'cadeaux',
      stat: 'box',
      min: 5,
      box: 'rare',
    },
  ],
  reward: 'xmas-sweater',
  chest: {
    tier: 'legendary',
    extras: [
      {
        kind: 'item',
        id: 'master-shlag',
        qty: 1,
        rarity: 3,
      },
      {
        kind: 'item',
        id: 'hyper-shlageball',
        qty: 20,
        rarity: 2,
      },
    ],
  },
  decor: () => import('~/components/festival/decor/Noel.vue').then(m => m.default),
}
