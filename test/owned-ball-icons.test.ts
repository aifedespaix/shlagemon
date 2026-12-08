import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createI18n } from 'vue-i18n'
import OwnedBall from '../src/components/shlagemon/OwnedBall.vue'
import TypeIcon from '../src/components/shlagemon/TypeIcon.vue'
import { feu } from '../src/data/shlagemons-type'

const i18n = createI18n({
  legacy: false,
  locale: 'en',
  missingWarn: false,
  fallbackWarn: false,
  messages: { en: {} },
})
const global = {
  plugins: [i18n],
  directives: { tooltip: {} },
}

describe('owned ball', () => {
  it('shows a star only at rarity 100', () => {
    expect(mount(OwnedBall, {
      props: { shiny: false, rarity: 40 },
      global,
    }).find('.star').exists()).toBe(false)
    expect(mount(OwnedBall, {
      props: { shiny: false, rarity: 100 },
      global,
    }).find('.star').exists()).toBe(true)
  })
  it('uses the Shlageball icon, with a rainbow ring when shiny', () => {
    const w = mount(OwnedBall, {
      props: { shiny: true, rarity: 1 },
      global,
    })
    expect(w.find('svg.ball-icon').exists()).toBe(true)
    expect(w.find('.rainbow').exists()).toBe(true)
    expect(mount(OwnedBall, {
      props: { shiny: false, rarity: 1 },
      global,
    }).find('.rainbow').exists()).toBe(false)
  })
  it('shows a grey outline ball with a spark for a species never caught', () => {
    const w = mount(OwnedBall, {
      props: { owned: false },
      global,
    })
    expect(w.find('svg.ball-icon').classes()).toContain('is-outline')
    expect(w.find('.spark').exists()).toBe(true)
    expect(w.find('.rainbow').exists()).toBe(false)
    expect(w.find('.star').exists()).toBe(false)
  })
})

describe('type icon', () => {
  it('is a keyboard-focusable button with an aria-label', () => {
    const w = mount(TypeIcon, {
      props: { value: feu },
      global,
    })
    expect(w.element.tagName).toBe('BUTTON')
    expect(w.attributes('aria-label')).toBeTruthy()
  })
})
