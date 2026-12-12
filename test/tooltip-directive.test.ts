import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, withDirectives } from 'vue'
import { hideTooltip, parseTooltip, tooltipDirective } from '../src/utils/tooltip'

describe('parseTooltip', () => {
  it('lit une chaîne, un objet et les modificateurs de placement', () => {
    expect(parseTooltip({
      value: 'a',
      modifiers: { bottom: true },
    })?.placement).toBe('bottom')
    expect(parseTooltip({
      value: { content: '<b>x</b>', html: true, placement: 'left' },
      modifiers: {},
    })).toMatchObject({ html: true, placement: 'left' })
    expect(parseTooltip({ value: undefined, modifiers: {} })).toBeNull()
    expect(parseTooltip({ value: '  ', modifiers: {} })).toBeNull()
  })
})

describe('v-tooltip', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    hideTooltip()
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  function setup(value: any = 'Bonjour') {
    const C = defineComponent({
      render: () => withDirectives(h('button', { id: 'b' }, 'x'), [
        [tooltipDirective, value],
      ]),
    })
    return mount(C, { attachTo: document.body })
  }
  const ev = (type: string, init: any = {}) => {
    const e = new Event(type, { bubbles: true, cancelable: true }) as any
    Object.assign(e, { pointerType: 'mouse', clientX: 0, clientY: 0 }, init)
    return e
  }

  it('s\'ouvre au survol souris après le délai, avec aria-describedby, et se ferme à la sortie', async () => {
    const w = setup()
    w.element.dispatchEvent(ev('pointerover'))
    expect(document.querySelector('.tt')).toBeNull()
    vi.advanceTimersByTime(250)
    await nextTick()
    const tt = document.querySelector('.tt') as HTMLElement
    expect(tt.dataset.open).toBe('true')
    expect(tt.textContent).toBe('Bonjour')
    expect(w.element.getAttribute('aria-describedby')).toBe(tt.id)
    w.element.dispatchEvent(ev('pointerout', { relatedTarget: document.body }))
    expect(tt.dataset.open).toBe('false')
    expect(w.element.hasAttribute('aria-describedby')).toBe(false)
  })

  it('ignore le survol émulé du tactile, ouvre à l\'appui long et avale le clic', async () => {
    const w = setup()
    const click = vi.fn()
    w.element.addEventListener('click', click)
    w.element.dispatchEvent(ev('pointerover', { pointerType: 'touch' }))
    w.element.dispatchEvent(ev('pointerdown', { pointerType: 'touch' }))
    vi.advanceTimersByTime(300)
    expect((document.querySelector('.tt') as HTMLElement | null)?.dataset.open).not.toBe('true')
    vi.advanceTimersByTime(200)
    expect((document.querySelector('.tt') as HTMLElement).dataset.open).toBe('true')
    w.element.dispatchEvent(ev('pointerup', { pointerType: 'touch' }))
    w.element.dispatchEvent(ev('click'))
    expect(click).not.toHaveBeenCalled()
    w.element.dispatchEvent(ev('keydown', { key: 'Escape' }))
    document.dispatchEvent(ev('keydown', { key: 'Escape' }))
    expect((document.querySelector('.tt') as HTMLElement).dataset.open).toBe('false')
  })

  it('un tap bref ne déclenche pas la bulle et laisse passer le clic', () => {
    const w = setup()
    const click = vi.fn()
    w.element.addEventListener('click', click)
    w.element.dispatchEvent(ev('pointerdown', { pointerType: 'touch' }))
    vi.advanceTimersByTime(100)
    w.element.dispatchEvent(ev('pointerup', { pointerType: 'touch' }))
    w.element.dispatchEvent(ev('click'))
    vi.advanceTimersByTime(1000)
    expect(click).toHaveBeenCalledOnce()
    expect(document.querySelector('.tt')).toBeNull()
  })
})
