import type { Festival } from '~/type/festival'
import { addDays, lunarNewYear } from '~/utils/festivalDates'

export const nouvelAnChinois: Festival = {
  id: 'nouvel-an-chinois',
  dates: (year) => {
    const start = lunarNewYear(year)
    return start && [
      addDays(start, -1),
      addDays(start, 14),
    ]
  },
  icon: 'i-mdi:firework',
  accent: '#d63031',
}
