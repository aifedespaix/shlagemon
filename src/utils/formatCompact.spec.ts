import { describe, expect, it } from 'vitest'
import { formatCompact, formatExact } from './formatCompact'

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
