import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import QuantityPicker from '../src/components/ui/QuantityPicker.vue'

function make(modelValue: number, max: number) {
  return mount(QuantityPicker, {
    props: { modelValue, min: 1, max },
    global: {
      stubs: { UiRange: true },
    },
  })
}

function chips(wrapper: ReturnType<typeof make>) {
  return wrapper.findAll('button').map(b => b.text().replace(/\s/g, ''))
}

describe('quantity picker chips', () => {
  it('keeps tens and hundreds when the player is very rich', () => {
    const labels = chips(make(1, 5_000_000))
    expect(labels).toEqual(expect.arrayContaining([
      '+10',
      '+100',
      '−10',
      '−100',
      'Max',
      'Min',
    ]))
  })

  it('gives a round number from the floor, then adds', async () => {
    const wrapper = make(1, 5000)
    const plus = () => wrapper.findAll('button').find(b => b.text() === '+100')!
    await plus().trigger('click')
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([100])
    await wrapper.setProps({ modelValue: 100 })
    await plus().trigger('click')
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual([200])
  })
})
