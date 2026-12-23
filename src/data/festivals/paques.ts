import type { Festival } from '~/type/festival'
import { addDays, easter } from '~/utils/festivalDates'

export const paques: Festival = {
  id: 'paques',
  dates: year => [
    addDays(easter(year), -7),
    addDays(easter(year), 7),
  ],
  icon: 'i-mdi:egg-easter',
  accent: '#f39c12',
  bonus: { xp: 1.25, shiny: 1.5 },
  quests: [
    {
      id: 'caniveaux',
      stat: 'hatch',
      min: 6,
      box: 'rare',
    },
    {
      id: 'lapins',
      stat: 'breed',
      min: 2,
      box: 'normal',
    },
    {
      id: 'chasse',
      stat: 'captures',
      min: 25,
      box: 'normal',
    },
    {
      id: 'controle',
      stat: 'wins',
      min: 250,
      box: 'normal',
    },
  ],
  reward: 'eggshell-helmet',
  chest: {
    tier: 'legendary',
  },
  decor: () => import('~/components/festival/decor/Paques.vue').then(m => m.default),
}
