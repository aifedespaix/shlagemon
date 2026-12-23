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
}
