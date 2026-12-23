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
}
