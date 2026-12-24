import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { createI18n } from 'vue-i18n'
import InfoCard from '../src/components/battle/InfoCard.vue'
import { carapouffe } from '../src/data/shlagemons/carapouffe'
import { useShlagedexStore } from '../src/stores/shlagedex'

function mountCard(props: Record<string, unknown>) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const dex = useShlagedexStore()
  const mon = dex.createShlagemon(carapouffe)
  const i18n = createI18n({
    legacy: false,
    locale: 'en',
    missingWarn: false,
    fallbackWarn: false,
    messages: { en: {} },
  })
  return mount(InfoCard, {
    props: {
      side: 'player',
      mon,
      hp: 100,
      maxHp: 200,
      color: '#3b82f6',
      ...props,
    },
    global: {
      plugins: [pinia, i18n],
      stubs: {
        ShlagemonType: true,
        UiAnimatedNumber: {
          props: ['value'],
          template: '<span>{{ value }}</span>',
        },
      },
    },
  })
}

describe('battle info card', () => {
  it('displays the latest HP without lag', async () => {
    const wrapper = mountCard({})
    await wrapper.setProps({ hp: 90 })
    await wrapper.setProps({ hp: 80 })
    await nextTick()
    expect(wrapper.get('.hp').text()).toContain('80')
    expect(wrapper.get('.gauge-fill').attributes('style')).toContain('width: 40%')
  })

  it('blinks the gauge below 25 % of HP', async () => {
    const wrapper = mountCard({ hp: 20 })
    expect(wrapper.get('.gauge-fill').classes()).toContain('low')
  })

  it('adds the shiny class to the name of a shiny Shlagemon', () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const mon = useShlagedexStore().createShlagemon(carapouffe)
    mon.isShiny = true
    const wrapper = mountCard({ mon })
    expect(wrapper.get('.name').classes()).toContain('shiny-text')
  })

  it('renders the extension slot under the card, inside the same edge', () => {
    const plain = mountCard({ side: 'enemy' })
    expect(plain.find('.extension').exists()).toBe(false)
    expect(plain.classes()).not.toContain('has-extension')
    const pinia = createPinia()
    setActivePinia(pinia)
    const mon = useShlagedexStore().createShlagemon(carapouffe)
    const wrapper = mount(InfoCard, {
      props: {
        side: 'enemy',
        mon,
        hp: 100,
        maxHp: 200,
        color: '#ef4444',
      },
      slots: { extension: '<button class="probe">capture</button>' },
      global: {
        plugins: [
          pinia,
          createI18n({
            legacy: false,
            locale: 'en',
            missingWarn: false,
            fallbackWarn: false,
            messages: { en: {} },
          }),
        ],
        stubs: { ShlagemonType: true, UiAnimatedNumber: true },
      },
    })
    expect(wrapper.classes()).toContain('has-extension')
    expect(wrapper.get('.extension .probe').exists()).toBe(true)
  })

  it('only shows the xp bar of the player', () => {
    const xp = mountCard({ barKind: 'xp', barValue: 40, barLabel: 'Experience 40 %' })
    expect(xp.get('.fine').attributes('aria-valuenow')).toBe('40')
    expect(mountCard({}).find('.fine').exists()).toBe(false)
  })

  it('replays the reaction at each new key', async () => {
    const wrapper = mountCard({})
    await wrapper.setProps({ reaction: 'damage', reactionKey: 1 })
    await nextTick()
    await nextTick()
    expect(wrapper.classes()).toContain('react-damage')
  })

  it('keeps a fixed red/blue edge that reactions never touch', async () => {
    const { readFileSync } = await import('node:fs')
    const css = readFileSync('src/components/battle/InfoCard.vue', 'utf8').split('<style scoped>')[1]
    expect(css).toMatch(/\.side-enemy\s*\{\s*--edge: #ef4444/)
    expect(css).toMatch(/\.side-player\s*\{\s*--edge: #3b82f6/)
    const reactRules = css.match(/\.react-[a-z]+\s*\{[^}]*\}/g) ?? []
    expect(reactRules.length).toBeGreaterThan(0)
    for (const rule of reactRules)
      expect(rule).not.toMatch(/box-shadow|border|outline/)
  })
})

describe('battle info card departure', () => {
  it('stays hidden and untouchable while the Shlagemon is gone', async () => {
    const wrapper = mountCard({ animated: true })
    expect(wrapper.classes()).not.toContain('gone')
    await wrapper.setProps({ exit: 'ko' })
    expect(wrapper.classes()).toContain('gone')
    await wrapper.setProps({ exit: null })
    expect(wrapper.classes()).not.toContain('gone')
  })
})
