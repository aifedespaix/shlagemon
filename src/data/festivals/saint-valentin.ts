import type { Festival } from '~/type/festival'
import { day } from '~/utils/festivalDates'

export const saintValentin: Festival = {
  id: 'saint-valentin',
  dates: year => [
    day(year, 2, 10),
    day(year, 2, 16),
  ],
  icon: 'i-mdi:heart',
  accent: '#e84393',
  bonus: { shiny: 2 },
  quests: [
    // Les balayages, pas les matchs : les profils à matcher finissent par manquer.
    {
      id: 'shlinder',
      stat: 'shlinder',
      min: 10,
      box: 'normal',
    },
    {
      id: 'foudre',
      stat: 'captures',
      min: 10,
      box: 'normal',
    },
    {
      id: 'canape',
      stat: 'couch',
      min: 1,
      box: 'normal',
    },
    {
      id: 'fruits',
      stat: 'hatch',
      min: 2,
      box: 'normal',
    },
    {
      id: 'plan',
      stat: 'breed',
      min: 1,
      box: 'rare',
    },
  ],
  reward: 'station-rose',
  chest: {
    tier: 'epic',
  },
  decor: () => import('~/components/festival/decor/SaintValentin.vue').then(m => m.default),
}
