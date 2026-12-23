import type { Festival } from '~/type/festival'
import { addDays, easter } from '~/utils/festivalDates'

export const paques: Festival = {
  id: 'paques',
  dates: year => [
    addDays(easter(year), -7),
    addDays(easter(year), 7),
  ],
  icon: 'i-mdi:egg-easter',
  accent: '#f39c12',
}
