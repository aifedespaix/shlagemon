import type { Festival } from '~/type/festival'
import { day } from '~/utils/festivalDates'

export const nouvelAn: Festival = {
  id: 'nouvel-an',
  dates: year => [
    day(year, 12, 31),
    day(year + 1, 1, 7),
  ],
  icon: 'i-mdi:party-popper',
  accent: '#8e44ad',
  bonus: { dollars: 1.5, xp: 1.25 },
  quests: [
    {
      id: 'sport',
      stat: 'wins',
      min: 150,
      box: 'normal',
    },
    {
      id: 'outing',
      stat: 'captures',
      min: 20,
      box: 'normal',
    },
    {
      id: 'sleep',
      stat: 'rest',
      min: 2,
      box: 'normal',
    },
    {
      id: 'settle',
      stat: 'dojo',
      min: 1,
      box: 'rare',
    },
    {
      id: 'gifts',
      stat: 'box',
      min: 8,
      box: 'rare',
    },
  ],
  reward: 'party-horn',
  chest: {
    tier: 'legendary',
    extras: [
      {
        kind: 'item',
        id: 'master-shlag',
        qty: 2,
        rarity: 3,
      },
    ],
  },
  decor: () => import('~/components/festival/decor/NouvelAn.vue').then(m => m.default),
}
