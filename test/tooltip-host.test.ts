import { describe, expect, it } from 'vitest'
import { pickTooltipContainer } from '../src/utils/tooltipHost'

describe('pickTooltipContainer', () => {
  it('retombe sur le fallback sans modale', () => {
    expect(pickTooltipContainer([], 'body')).toBe('body')
  })
  it('choisit la modale la plus récente', () => {
    expect(pickTooltipContainer(['a', 'b'], 'body')).toBe('b')
  })
})
