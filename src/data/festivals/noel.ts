import type { Festival } from '~/type/festival'
import { day } from '~/utils/festivalDates'

export const noel: Festival = {
  id: 'noel',
  dates: year => [
    day(year, 12, 1),
    day(year, 12, 30),
  ],
  icon: 'i-mdi:pine-tree',
  accent: '#c0392b',
}
