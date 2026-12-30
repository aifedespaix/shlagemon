import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { carapouffe } from '~/data/shlagemons/carapouffe'
import { useShlagedexStore } from '~/stores/shlagedex'
import { createDexShlagemon } from '~/utils/dexFactory'
import History from './History.vue'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}))
vi.mock('~/composables/useNumberFormat', () => ({
  useNumberFormat: () => ({ fmt: String }),
}))

function render(captureOrigin?: { zoneId: string }) {
  const mon = createDexShlagemon(carapouffe)
  mon.captureOrigin = captureOrigin
  return mount(History, {
    props: { mon },
    global: {
      stubs: {
        ShlagemonDetailBlock: { template: '<div><slot /></div>' },
      },
    },
  })
}

describe('détail : historique', () => {
  it('propose d’aller à la zone de capture, et seulement quand elle est connue', () => {
    setActivePinia(createPinia())
    useShlagedexStore()
    expect(render({ zoneId: 'plaine-kekette' }).find('[data-test="capture-origin-go"]').exists()).toBe(true)
    expect(render().find('[data-test="capture-origin-go"]').exists()).toBe(false)
  })
})
