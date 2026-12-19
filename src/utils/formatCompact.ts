/**
 * Formatage des grands nombres façon apps modernes : 9 999 reste entier,
 * puis 12,3 k / 56 M / 81 Md (fr) ou 12.3K / 56M / 81B (en).
 * Troncature (et non arrondi) pour ne jamais afficher plus que ce que le joueur possède.
 */
const COMPACT_FROM = 10_000

type FormatterOptions = Intl.NumberFormatOptions & { roundingMode?: string }

const cache = new Map<string, Intl.NumberFormat>()

function getFormatter(locale: string | undefined, compact: boolean, digits = 0) {
  const key = `${locale ?? ''}|${compact}|${digits}`
  let fmt = cache.get(key)
  if (!fmt) {
    const options: FormatterOptions = compact
      ? {
          notation: 'compact',
          compactDisplay: 'short',
          maximumFractionDigits: 1,
          roundingMode: 'trunc',
        }
      : { minimumFractionDigits: digits, maximumFractionDigits: digits }
    fmt = new Intl.NumberFormat(locale, options)
    cache.set(key, fmt)
  }
  return fmt
}

/** `fractionDigits` ne s'applique qu'aux nombres sous le seuil de compaction. */
export function formatCompact(value: number, locale?: string, fractionDigits = 0): string {
  if (!Number.isFinite(value))
    return String(value)
  const compact = Math.abs(value) >= COMPACT_FROM
  return getFormatter(locale, compact, fractionDigits).format(value)
}

/** Valeur exacte, avec séparateurs de milliers de la locale. */
export function formatExact(value: number, locale?: string, fractionDigits = 0): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value)
}

/** Vrai si `formatCompact` abrège ce nombre (donc qu'une infobulle exacte est utile). */
export function isCompacted(value: number): boolean {
  return Number.isFinite(value) && Math.abs(value) >= COMPACT_FROM
}
