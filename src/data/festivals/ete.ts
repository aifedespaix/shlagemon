import type { Festival } from '~/type/festival'
import { day } from '~/utils/festivalDates'

export const ete: Festival = {
  id: 'ete',
  dates: year => [
    day(year, 7, 1),
    day(year, 8, 31),
  ],
  icon: 'i-mdi:white-balance-sunny',
  accent: '#e1a100',
}
