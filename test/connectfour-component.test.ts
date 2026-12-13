import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createI18n } from 'vue-i18n'
import MiniGamePuissance4 from '../src/components/minigame/ConnectFour.vue'
import { COLS } from '../src/composables/useConnectFour'

function factory() {
  return mount(MiniGamePuissance4, {
    global: {
      plugins: [
        createI18n({
          legacy: false,
          locale: 'fr',
          missingWarn: false,
          fallbackWarn: false,
          messages: { fr: {} },
        }),
      ],
    },
  })
}

describe('connect four component', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.useFakeTimers()
  })

  it('renders without crashing', () => {
    expect(factory().exists()).toBe(true)
  })

  it('exposes only the visible columns as buttons', () => {
    const wrapper = factory()
    const buttons = wrapper.findAll('button')
    expect(buttons.length).toBe(COLS - 2)
  })

  it('keeps the edge columns out of the accessibility tree and the tab order', () => {
    const wrapper = factory()
    const edges = wrapper.findAll('.c4-edge')
    expect(edges.length).toBe(2)
    for (const edge of edges) {
      expect(edge.attributes('aria-hidden')).toBe('true')
      expect(edge.attributes('tabindex')).toBeUndefined()
      expect(edge.attributes('role')).toBeUndefined()
      expect(edge.attributes('aria-label')).toBeUndefined()
      expect(edge.element.tagName).not.toBe('BUTTON')
    }
  })

  it('still lets the player drop a disc in a hidden edge column (easter egg)', async () => {
    const wrapper = factory()
    await wrapper.findAll('.c4-edge')[0].trigger('click')
    // une première pose dans la colonne 0 : le jeton est sur la dernière rangée
    expect(wrapper.findAll('.c4-slot').filter(s => s.isVisible()).length).toBeGreaterThanOrEqual(1)
    const live = wrapper.find('[role="status"]').text()
    // aucune indication de colonne ne doit fuiter pour le passage secret
    expect(live).not.toMatch(/[089]/)
  })
})
