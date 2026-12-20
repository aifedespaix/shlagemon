import { describe, expect, it } from 'vitest'
import { lootOpenAction } from '~/utils/lootOpenFlow'

describe('lootOpenAction', () => {
  it('starts a closed, unopened box', () => {
    expect(lootOpenAction('closed', false)).toBe('start')
  })

  it('never starts twice', () => {
    expect(lootOpenAction('closed', true)).toBe('none')
  })

  it('does nothing when the box is gone', () => {
    expect(lootOpenAction('closed', false, true)).toBe('none')
  })

  it('skips while the animation plays', () => {
    expect(lootOpenAction('opening', true)).toBe('skip')
    expect(lootOpenAction('reveal', true)).toBe('skip')
  })

  it('ignores presses once finished', () => {
    expect(lootOpenAction('done', true)).toBe('none')
  })
})
