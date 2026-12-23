import type { Festival } from '~/type/festival'
import { day } from '~/utils/festivalDates'

export const rentree: Festival = {
  id: 'rentree',
  dates: year => [
    day(year, 9, 1),
    day(year, 9, 14),
  ],
  icon: 'i-mdi:school',
  accent: '#00897b',
  bonus: { xp: 1.5 },
  quests: [
    {
      id: 'rattrapage',
      stat: 'dojo',
      min: 3,
      box: 'rare',
    },
    {
      id: 'svt',
      stat: 'breed',
      min: 2,
      box: 'normal',
    },
    {
      id: 'reveil',
      stat: 'wins',
      min: 300,
      box: 'normal',
    },
    {
      id: 'fournitures',
      stat: 'captures',
      min: 20,
      box: 'normal',
    },
  ],
  reward: 'new-schoolbag',
  chest: { tier: 'epic' },
  decor: () => import('~/components/festival/decor/Rentree.vue').then(m => m.default),
}
