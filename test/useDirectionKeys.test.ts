import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { directionFromKey, DIRECTIONS, isTypingTarget, useDirectionKeys } from '../src/composables/useDirectionKeys'

function setup(enabled = ref(true)) {
  const onDir = vi.fn()
  const Comp = defineComponent({
    setup() {
      useDirectionKeys(onDir, { enabled })
      return () => h('div', [
        h('input', { id: 'field' }),
      ])
    },
  })
  const wrapper = mount(Comp, { attachTo: document.body })
  return { onDir, wrapper, enabled }
}
function press(init: KeyboardEventInit, target: EventTarget = document.body) {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(event)
  return event
}

describe('directionFromKey', () => {
  it('maps arrows, WASD and ZQSD', () => {
    expect(directionFromKey('ArrowUp')).toBe('up')
    expect(directionFromKey('w')).toBe('up')
    expect(directionFromKey('Z')).toBe('up')
    expect(directionFromKey('q')).toBe('left')
    expect(directionFromKey('a')).toBe('left')
    expect(directionFromKey('s')).toBe('down')
    expect(directionFromKey('D')).toBe('right')
    expect(directionFromKey('x')).toBeNull()
  })
  it('keeps the historical order', () => {
    expect(DIRECTIONS).toEqual(['up', 'right', 'down', 'left'])
  })
  it('recognises text fields', () => {
    expect(isTypingTarget(document.createElement('input'))).toBe(true)
    expect(isTypingTarget(document.createElement('div'))).toBe(false)
    expect(isTypingTarget(null)).toBe(false)
  })
})

describe('useDirectionKeys', () => {
  it('calls back and blocks default + later listeners', () => {
    const { onDir, wrapper } = setup()
    const later = vi.fn()
    window.addEventListener('keydown', later)
    const ev = press({ key: 's' })
    expect(onDir).toHaveBeenCalledWith('down')
    expect(ev.defaultPrevented).toBe(true)
    expect(later).not.toHaveBeenCalled()
    window.removeEventListener('keydown', later)
    wrapper.unmount()
  })
  it('ignores text fields, modifiers, repeats and disabled state', () => {
    const { onDir, wrapper, enabled } = setup()
    press({ key: 'd' }, wrapper.find('#field').element)
    press({ key: 'd', ctrlKey: true })
    press({ key: 'd', repeat: true })
    expect(onDir).not.toHaveBeenCalled()
    enabled.value = false
    press({ key: 'ArrowLeft' })
    expect(onDir).not.toHaveBeenCalled()
    enabled.value = true
    press({ key: 'ArrowLeft' })
    expect(onDir).toHaveBeenCalledWith('left')
    wrapper.unmount()
  })
  it('stops listening once unmounted', () => {
    const { onDir, wrapper } = setup()
    wrapper.unmount()
    press({ key: 'ArrowUp' })
    expect(onDir).not.toHaveBeenCalled()
  })
})
