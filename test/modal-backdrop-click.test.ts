import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { useBackdropClick } from '../src/composables/useBackdropClick'

function setup() {
  const onClose = vi.fn()
  const wrapper = mount(defineComponent({
    setup() {
      const backdrop = useBackdropClick(onClose)
      return () => h('div', {
        onPointerdown: backdrop.pointerdown,
        onPointerup: backdrop.pointerup,
        onClick: backdrop.click,
      }, [
        h('input'),
      ])
    },
  }))
  return {
    onClose,
    wrapper,
    input: wrapper.find('input'),
  }
}

describe('useBackdropClick', () => {
  it('ferme sur un clic franc à l’extérieur', async () => {
    const { onClose, wrapper } = setup()
    await wrapper.trigger('pointerdown')
    await wrapper.trigger('pointerup')
    await wrapper.trigger('click')
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('ignore un appui dans le champ relâché à l’extérieur', async () => {
    const { onClose, wrapper, input } = setup()
    await input.trigger('pointerdown')
    await wrapper.trigger('pointerup')
    await wrapper.trigger('click')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('ignore un appui à l’extérieur relâché dans le contenu', async () => {
    const { onClose, wrapper, input } = setup()
    await wrapper.trigger('pointerdown')
    await input.trigger('pointerup')
    await wrapper.trigger('click')
    expect(onClose).not.toHaveBeenCalled()
  })
})
