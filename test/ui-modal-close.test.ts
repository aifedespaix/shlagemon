import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Modal from '../src/components/ui/Modal.vue'

describe('ui modal close', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    HTMLDialogElement.prototype.showModal = function () {
      this.setAttribute('open', '')
    }
    HTMLDialogElement.prototype.close = function () {
      this.removeAttribute('open')
      this.dispatchEvent(new Event('close'))
    }
  })
  afterEach(() => vi.useRealTimers())

  it('se ferme même sans animationend', async () => {
    const wrapper = mount(Modal, {
      props: { modelValue: true },
      global: {
        stubs: { teleport: true },
      },
    })
    await wrapper.setProps({ modelValue: false })
    vi.advanceTimersByTime(400)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual([false])
    expect(wrapper.find('dialog').attributes('open')).toBeUndefined()
  })
})
