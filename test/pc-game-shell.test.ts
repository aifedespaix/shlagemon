import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createI18n } from 'vue-i18n'
import Shell from '../src/components/pc/game/Shell.vue'

function factory(props: Record<string, unknown> = {}) {
  const close = vi.fn()
  const wrapper = mount(Shell, {
    props: {
      game: 'ricochet',
      title: 'Game',
      level: 1,
      labels: { 1: 'A', 2: 'B', 3: 'C' },
      help: ['one', 'two', 'three'],
      dirty: true,
      ...props,
    },
    global: {
      plugins: [
        createI18n({
          legacy: false,
          locale: 'en',
          missingWarn: false,
          fallbackWarn: false,
          messages: { en: {} },
        }),
      ],
      provide: {
        pcWindow: { close },
      },
      stubs: {
        PcGameLevelPicker: { template: '<div class="picker" />' },
        PcGameReward: true,
        UiButton: { template: '<button><slot /></button>' },
      },
    },
  })
  return { wrapper, close }
}

const restartButton = (w: ReturnType<typeof factory>['wrapper']) => w.findAll('footer button').at(-1)!

describe('pc game shell', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    vi.useFakeTimers()
  })

  it('shows the rules on the first launch only', async () => {
    const { wrapper } = factory()
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[role=dialog]').exists()).toBe(true)
    await wrapper.find('[role=dialog] button').trigger('click')
    expect(wrapper.find('[role=dialog]').exists()).toBe(false)
    const second = factory().wrapper
    await second.vm.$nextTick()
    expect(second.find('[role=dialog]').exists()).toBe(false)
  })

  it('needs two taps to restart a game in progress', async () => {
    const { wrapper } = factory()
    await restartButton(wrapper).trigger('click')
    expect(wrapper.emitted('restart')).toBeUndefined()
    await restartButton(wrapper).trigger('click')
    expect(wrapper.emitted('restart')).toHaveLength(1)
  })

  it('forgets the first tap after 3 seconds', async () => {
    const { wrapper } = factory()
    await restartButton(wrapper).trigger('click')
    vi.advanceTimersByTime(3100)
    await restartButton(wrapper).trigger('click')
    expect(wrapper.emitted('restart')).toBeUndefined()
  })

  it('restarts at once when nothing is in progress', async () => {
    const { wrapper } = factory({ dirty: false })
    await restartButton(wrapper).trigger('click')
    expect(wrapper.emitted('restart')).toHaveLength(1)
  })

  it('closes the window with the back button', async () => {
    const { wrapper, close } = factory()
    await wrapper.find('header button').trigger('click')
    expect(close).toHaveBeenCalledOnce()
  })
})

describe('pc game shell shortcuts', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    localStorage.setItem('shlagemon-pc-help', JSON.stringify({ ricochet: true }))
    vi.useFakeTimers()
  })

  const press = (key: string, init: KeyboardEventInit = {}, target: EventTarget = window) =>
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init }))

  it('restarts with R, pressed twice when a game is in progress', () => {
    const { wrapper } = factory()
    press('r')
    expect(wrapper.emitted('restart')).toBeUndefined()
    press('r')
    expect(wrapper.emitted('restart')).toHaveLength(1)
    wrapper.unmount()
  })

  it('leaves text fields and Ctrl+R alone', () => {
    const { wrapper } = factory({ dirty: false })
    const input = document.createElement('input')
    document.body.append(input)
    press('r', {}, input)
    press('r', { ctrlKey: true })
    expect(wrapper.emitted('restart')).toBeUndefined()
    input.remove()
    wrapper.unmount()
  })
})
