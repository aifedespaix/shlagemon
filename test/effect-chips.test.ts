import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createI18n } from 'vue-i18n'
import EffectChips from '../src/components/battle/EffectChips.vue'

const i18n = createI18n({
  legacy: false,
  locale: 'fr',
  messages: { fr: {} },
  missingWarn: false,
  fallbackWarn: false,
})

function effect(over: Record<string, unknown> = {}) {
  return {
    id: 1,
    type: 'attack',
    percent: 25,
    icon: 'i-game-icons:round-potion',
    expiresAt: Date.now() + 300000,
    total: 600000,
    ...over,
  } as any
}

describe('effectChips', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  function mountChips(effects: any[]) {
    return mount(EffectChips, {
      props: { effects },
      global: {
        plugins: [i18n],
        directives: {
          tooltip: () => {},
        },
      },
    })
  }

  it('renders nothing without effects and no timer', () => {
    const w = mountChips([])
    expect(w.find('.fx-row').exists()).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('fills the chip with the remaining fraction of the total', () => {
    const w = mountChips([
      effect(),
    ])
    expect(w.find('.fx').attributes('style')).toContain('--f: 50.0%')
  })

  it('shows seconds instead of the icon in the last 10 seconds', () => {
    const w = mountChips([
      effect({ expiresAt: Date.now() + 7200 }),
    ])
    expect(w.find('.fx').classes()).toContain('last')
    expect(w.find('.secs').text()).toBe('8')
    expect(w.find('.icon').exists()).toBe(false)
  })

  it('uses 10 minutes when the effect has no total (old saves)', () => {
    const w = mountChips([
      effect({ total: undefined, expiresAt: Date.now() + 150000 }),
    ])
    expect(w.find('.fx').attributes('style')).toContain('--f: 25.0%')
  })
})
