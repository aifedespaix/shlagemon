import type { Festival } from '~/type/festival'
import { day } from '~/utils/festivalDates'

export const premierAvril: Festival = {
  id: 'premier-avril',
  dates: year => [
    day(year, 4, 1),
    day(year, 4, 2),
  ],
  icon: 'i-mdi:fish',
  accent: '#0984e3',
  bonus: { shiny: 3 },
  // La première édition ne dure que deux jours : des quêtes courtes.
  quests: [
    {
      id: 'bancs',
      stat: 'wins',
      min: 50,
      box: 'normal',
    },
    {
      id: 'friture',
      stat: 'captures',
      min: 5,
      box: 'normal',
    },
    {
      id: 'arete',
      stat: 'trash',
      min: 1,
      box: 'normal',
    },
  ],
  reward: 'back-fish',
  chest: {
    tier: 'rare',
    extras: [
      {
        kind: 'item',
        id: 'bouteille-pisse',
        qty: 1,
        rarity: 0,
      },
    ],
  },
  decor: () => import('~/components/festival/decor/PremierAvril.vue').then(m => m.default),
}
