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
}
