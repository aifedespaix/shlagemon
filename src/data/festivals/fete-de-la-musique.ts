import type { Festival } from '~/type/festival'
import { day } from '~/utils/festivalDates'

export const feteDeLaMusique: Festival = {
  id: 'fete-de-la-musique',
  dates: year => [
    day(year, 6, 19),
    day(year, 6, 23),
  ],
  icon: 'i-mdi:music',
  accent: '#6c5ce7',
  bonus: { xp: 1.3 },
  quests: [
    {
      id: 'sono',
      stat: 'listen',
      min: 5,
      box: 'normal',
    },
    {
      id: 'requetes',
      stat: 'splotsearch',
      min: 3,
      box: 'normal',
    },
    {
      id: 'tapage',
      stat: 'wins',
      min: 150,
      box: 'rare',
    },
  ],
  reward: 'stolen-speaker',
  chest: { tier: 'epic' },
  music: 'sono-balcon',
  decor: () => import('~/components/festival/decor/FeteDeLaMusique.vue').then(m => m.default),
}
