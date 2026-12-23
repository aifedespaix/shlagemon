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
}
