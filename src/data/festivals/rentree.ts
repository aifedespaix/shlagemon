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
}
