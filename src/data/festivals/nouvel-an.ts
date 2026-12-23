import type { Festival } from '~/type/festival'
import { day } from '~/utils/festivalDates'

export const nouvelAn: Festival = {
  id: 'nouvel-an',
  dates: year => [
    day(year, 12, 31),
    day(year + 1, 1, 7),
  ],
  icon: 'i-mdi:party-popper',
  accent: '#8e44ad',
}
