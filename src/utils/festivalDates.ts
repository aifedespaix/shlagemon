/** Jour local à minuit ; `month` de 1 à 12. */
export function day(year: number, month: number, date: number): Date {
  return new Date(year, month - 1, date)
}

export function addDays(at: Date, n: number): Date {
  return new Date(at.getFullYear(), at.getMonth(), at.getDate() + n)
}

/** Dimanche de Pâques (calendrier grégorien, algorithme de Meeus). */
export function easter(year: number): Date {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const n = h + l - 7 * m + 114
  return day(year, Math.floor(n / 31), (n % 31) + 1)
}

/** Nouvel an lunaire `[mois, jour]` ; au-delà de la table, la fête ne s'affiche plus. */
const LUNAR_NEW_YEAR: Record<number, [number, number]> = {
  2026: [2, 17],
  2027: [2, 6],
  2028: [1, 26],
  2029: [2, 13],
  2030: [2, 3],
  2031: [1, 23],
  2032: [2, 11],
  2033: [1, 31],
  2034: [2, 19],
  2035: [2, 8],
  2036: [1, 28],
  2037: [2, 15],
  2038: [2, 4],
  2039: [1, 24],
  2040: [2, 12],
}

export function lunarNewYear(year: number): Date | null {
  const found = LUNAR_NEW_YEAR[year]
  return found
    ? day(year, ...found)
    : null
}
