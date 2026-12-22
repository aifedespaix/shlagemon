import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import UiBadge from '../src/components/ui/Badge.vue'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (k: string) => k,
  }),
}))

function mountInButton(clearable: boolean) {
  const onButton = vi.fn()
  const onClear = vi.fn()
  const wrapper = mount({
    render: () => h('button', { onClick: onButton }, [
      h(UiBadge, { clearable, onClear }, () => '3'),
    ]),
  })
  return { wrapper, onButton, onClear }
}

describe('uiBadge clearable', () => {
  it('marks as seen without triggering what is underneath', async () => {
    const { wrapper, onButton, onClear } = mountInButton(true)
    await wrapper.get('[role="status"]').trigger('click')
    expect(onClear).toHaveBeenCalledOnce()
    expect(onButton).not.toHaveBeenCalled()
  })

  it('lets the click through otherwise', async () => {
    const { wrapper, onButton, onClear } = mountInButton(false)
    await wrapper.get('[role="status"]').trigger('click')
    expect(onClear).not.toHaveBeenCalled()
    expect(onButton).toHaveBeenCalledOnce()
  })
})
