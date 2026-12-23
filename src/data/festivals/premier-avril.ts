import type { Festival } from '~/type/festival'
import { day } from '~/utils/festivalDates'

export const premierAvril: Festival = {
  id: 'premier-avril',
  dates: year => [
    day(year, 4, 1),
    day(year, 4, 2),
  ],
  icon: 'i-mdi:fish',
  accent: '#0984e3',
}
