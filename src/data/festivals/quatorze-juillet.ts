import type { Festival } from '~/type/festival'
import { day } from '~/utils/festivalDates'

export const quatorzeJuillet: Festival = {
  id: 'quatorze-juillet',
  dates: year => [
    day(year, 7, 13),
    day(year, 7, 15),
  ],
  icon: 'i-mdi:fireworks',
  accent: '#2d5bd1',
  bonus: { dollars: 1.5 },
  quests: [
    {
      id: 'mortiers',
      stat: 'wins',
      min: 100,
      box: 'normal',
    },
    {
      id: 'defile',
      stat: 'captures',
      min: 10,
      box: 'normal',
    },
    {
      id: 'bal',
      stat: 'rest',
      min: 1,
      box: 'normal',
    },
  ],
  reward: 'market-mortar',
  chest: { tier: 'epic' },
  decor: () => import('~/components/festival/decor/QuatorzeJuillet.vue').then(m => m.default),
}
