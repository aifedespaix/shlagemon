import type { Festival } from '~/type/festival'
import { addDays, day } from '~/utils/festivalDates'

export const beaujolais: Festival = {
  id: 'beaujolais',
  dates: (year) => {
    // Troisième jeudi de novembre.
    const first = day(year, 11, 1)
    const thursday = addDays(first, ((4 - first.getDay() + 7) % 7) + 14)
    return [
      thursday,
      addDays(thursday, 3),
    ]
  },
  icon: 'i-mdi:glass-wine',
  accent: '#8e1538',
  bonus: { dollars: 1.4 },
  quests: [
    {
      id: 'tournees',
      stat: 'round',
      min: 4,
      box: 'rare',
    },
    {
      id: 'belote',
      stat: 'bjhand',
      min: 5,
      box: 'normal',
    },
    {
      id: 'comptoir',
      stat: 'wins',
      min: 120,
      box: 'normal',
    },
  ],
  reward: 'wine-cubi',
  chest: { tier: 'rare' },
  decor: () => import('~/components/festival/decor/Beaujolais.vue').then(m => m.default),
}
