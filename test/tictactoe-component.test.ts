import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createI18n } from 'vue-i18n'
import TicTacToe from '../src/components/minigame/TicTacToe.vue'

function factory() {
  return mount(TicTacToe, {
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

describe('tic tac toe component', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.useFakeTimers()
  })

  it('exposes only the 9 visible cells as buttons', () => {
    const wrapper = factory()
    expect(wrapper.findAll('button').length).toBe(9)
  })

  it('hides the outer ring from keyboard and assistive tech', () => {
    const wrapper = factory()
    const ring = wrapper.findAll('.ttt-cell').filter(c => c.element.tagName !== 'BUTTON')
    expect(ring.length).toBe(16)
    for (const c of ring) {
      expect(c.attributes('aria-hidden')).toBe('true')
      expect(c.attributes('tabindex')).toBeUndefined()
      expect(c.attributes('role')).toBeUndefined()
      expect(c.attributes('aria-label')).toBeUndefined()
    }
  })

  it('easter egg: three outer cells in a row win the game', async () => {
    const wrapper = factory()
    const ring = wrapper.findAll('.ttt-cell').filter(c => c.element.tagName !== 'BUTTON')
    // première rangée de la couronne : cases 0, 1, 2 — mais 1 et 2 sont du milieu ? non : 0..4 sont tous hors grille
    const firstRow = wrapper.findAll('.ttt-cell').slice(0, 3)
    for (const [n, cell] of firstRow.entries()) {
      await cell.trigger('click')
      if (n < 2) {
        // laisser l'adversaire jouer (case du milieu uniquement)
        vi.advanceTimersByTime(2000)
        await wrapper.vm.$nextTick()
      }
    }
    vi.advanceTimersByTime(2000)
    expect(wrapper.emitted('win')).toBeTruthy()
    expect(ring.length).toBe(16)
  })
})
