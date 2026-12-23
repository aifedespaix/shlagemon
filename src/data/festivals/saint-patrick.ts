import type { Festival } from '~/type/festival'
import { day } from '~/utils/festivalDates'

export const saintPatrick: Festival = {
  id: 'saint-patrick',
  dates: year => [
    day(year, 3, 14),
    day(year, 3, 18),
  ],
  icon: 'i-mdi:clover',
  accent: '#27ae60',
  bonus: { dollars: 1.25, shiny: 1.5 },
  quests: [
    {
      id: 'tournees',
      stat: 'round',
      min: 5,
      box: 'rare',
    },
    {
      id: 'tapis',
      stat: 'bjhand',
      min: 10,
      box: 'normal',
    },
    {
      id: 'bagarre',
      stat: 'wins',
      min: 150,
      box: 'normal',
    },
  ],
  reward: 'gum-clover',
  chest: { tier: 'epic' },
  decor: () => import('~/components/festival/decor/SaintPatrick.vue').then(m => m.default),
}
