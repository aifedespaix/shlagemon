import type { Festival } from '~/type/festival'
import { day } from '~/utils/festivalDates'

export const halloween: Festival = {
  id: 'halloween',
  dates: year => [
    day(year, 10, 1),
    day(year, 11, 1),
  ],
  icon: 'i-mdi:halloween',
  accent: '#e67e22',
  bonus: { shiny: 2, dollars: 1.2 },
  // Un mois entier devant soi : des quêtes longues.
  quests: [
    {
      id: 'porte',
      stat: 'wins',
      min: 600,
      box: 'rare',
    },
    {
      id: 'bonbons',
      stat: 'captures',
      min: 50,
      box: 'normal',
    },
    {
      id: 'citrouilles',
      stat: 'hatch',
      min: 5,
      box: 'normal',
    },
    {
      id: 'zombies',
      stat: 'burnout',
      min: 3,
      box: 'rare',
    },
    {
      id: 'butin',
      stat: 'box',
      min: 15,
      box: 'epic',
    },
  ],
  // « Citrouille du dealer ».
  reward: 'trash-costume',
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
  decor: () => import('~/components/festival/decor/Halloween.vue').then(m => m.default),
}
