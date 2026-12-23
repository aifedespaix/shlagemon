import type { Festival } from '~/type/festival'
import { day } from '~/utils/festivalDates'

export const quatorzeJuillet: Festival = {
  id: 'quatorze-juillet',
  dates: year => [
    day(year, 7, 13),
    day(year, 7, 15),
  ],
  icon: 'i-mdi:fireworks',
  accent: '#2d5bd1',
}
