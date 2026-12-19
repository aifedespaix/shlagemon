import { formatCompact, formatExact, isCompacted } from '~/utils/formatCompact'

/**
 * Formatage unique des nombres affichés : abrégé (K, M, Md…) dès 10 000,
 * avec la valeur exacte disponible pour les infobulles.
 */
export function useNumberFormat() {
  const { locale } = useI18n()
  const fmt = (value: number, fractionDigits = 0) => formatCompact(value, locale.value, fractionDigits)
  /** Valeur exacte (milliers séparés) si le nombre est abrégé, sinon undefined. */
  const exact = (value: number) => isCompacted(value)
    ? formatExact(value, locale.value)
    : undefined
  return { fmt, exact }
}
