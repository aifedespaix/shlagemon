import { describe, expect, it } from 'vitest'
import { formatCompact, formatExact, isCompacted } from './formatCompact'

describe('formatCompact', () => {
  it('garde les petits nombres entiers', () => {
    expect(formatCompact(0, 'en')).toBe('0')
    expect(formatCompact(9999, 'en')).toBe('9,999')
  })
  it('compacte les grands nombres en anglais', () => {
    expect(formatCompact(23_000, 'en')).toBe('23K')
    expect(formatCompact(56_400_000, 'en')).toBe('56.4M')
    expect(formatCompact(81_000_000_000, 'en')).toBe('81B')
  })
  it('tronque sans surestimer', () => {
    expect(formatCompact(1_999_999, 'en')).toBe('1.9M')
    expect(formatCompact(12_399, 'en')).toBe('12.3K')
  })
  it('suit les conventions françaises', () => {
    expect(formatCompact(81_000_000_000, 'fr').replace(/\s/g, '')).toBe('81Md')
    expect(formatCompact(56_000_000, 'fr').replace(/\s/g, '')).toBe('56M')
  })
  it('donne la valeur exacte', () => {
    expect(formatExact(1234567, 'en')).toBe('1,234,567')
  })
})

describe('formatCompact – cas limites', () => {
  it('gère les négatifs', () => {
    expect(formatCompact(-5, 'en')).toBe('-5')
    expect(formatCompact(-23_000, 'en')).toBe('-23K')
    expect(formatCompact(-1_999_999, 'en')).toBe('-1.9M')
  })
  it('gère les milliers et le seuil', () => {
    expect(formatCompact(10_000, 'en')).toBe('10K')
    expect(formatCompact(9_999, 'fr').replace(/\s/g, '')).toBe('9999')
  })
  it('gère les décimales sous le seuil', () => {
    expect(formatCompact(55.45, 'en', 1)).toBe('55.5')
    expect(formatCompact(12.5, 'fr', 1)).toBe('12,5')
    expect(formatCompact(7.9, 'en')).toBe('8')
  })
  it('gère les milliards et au-delà', () => {
    expect(formatCompact(2_500_000_000, 'en')).toBe('2.5B')
    expect(formatCompact(3_000_000_000_000, 'en')).toBe('3T')
    expect(formatCompact(2_500_000_000, 'fr').replace(/\s/g, '')).toBe('2,5Md')
  })
  it('gère les valeurs non finies', () => {
    expect(formatCompact(Number.NaN, 'en')).toBe('NaN')
    expect(formatCompact(Infinity, 'en')).toBe('Infinity')
  })
  it('détecte les nombres abrégés', () => {
    expect(isCompacted(9_999)).toBe(false)
    expect(isCompacted(-10_000)).toBe(true)
    expect(isCompacted(Number.NaN)).toBe(false)
  })
  it('valeur exacte avec décimales', () => {
    expect(formatExact(1234.5, 'fr', 1).replace(/\s/g, ' ')).toMatch(/1\s?234,5/)
  })
})
