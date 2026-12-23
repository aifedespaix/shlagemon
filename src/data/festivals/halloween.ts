import type { Festival } from '~/type/festival'
import { day } from '~/utils/festivalDates'

export const halloween: Festival = {
  id: 'halloween',
  dates: year => [
    day(year, 10, 1),
    day(year, 11, 1),
  ],
  icon: 'i-mdi:halloween',
  accent: '#e67e22',
}
