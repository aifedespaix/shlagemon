import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { createI18n } from 'vue-i18n'
import InfoCard from '../src/components/battle/InfoCard.vue'
import { carapouffe } from '../src/data/shlagemons/carapouffe'
import { useDexDetailModalStore } from '../src/stores/dexDetailModal'
import { useDexInfoModalStore } from '../src/stores/dexInfoModal'
import { useShlagedexStore } from '../src/stores/shlagedex'

const messages = {
  en: {
    components: {
      battle: {
        Shlagemon: { infoTooltip: 'info' },
      },
    },
  },
}

describe('battle info card details button', () => {
  it('opens the full Shlagédex sheet when shlagemon belongs to player', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const dex = useShlagedexStore()
    const infoModal = useDexDetailModalStore()
    const spy = vi.spyOn(infoModal, 'open')
    const mon = dex.createShlagemon(carapouffe)

    const i18n = createI18n({ legacy: false, locale: 'en', messages })

    const wrapper = mount(InfoCard, {
      props: {
        mon,
        hp: 10,
        maxHp: 20,
        color: '#3b82f6',
        side: 'player',
      },
      global: {
        plugins: [pinia, i18n],
        stubs: {
          DiseaseBadge: true,
          InventoryWearableItemIcon: true,
          ShlagemonType: true,
          UiProgressBar: true,
        },
        directives: {
          tooltip: () => {},
        },
      },
    })

    await wrapper.find('.info-dot').trigger('click')
    expect(spy).toHaveBeenCalledWith(mon, expect.objectContaining({ fight: true }))
  })

  it('opens the reduced fight sheet for enemy shlagemon', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const dex = useShlagedexStore()
    const infoModal = useDexInfoModalStore()
    const spy = vi.spyOn(infoModal, 'open')
    const mon = dex.createShlagemon(carapouffe)

    const i18n = createI18n({ legacy: false, locale: 'en', messages })

    const wrapper = mount(InfoCard, {
      props: {
        mon,
        hp: 10,
        maxHp: 20,
        color: '#ef4444',
        side: 'enemy',
      },
      global: {
        plugins: [pinia, i18n],
        stubs: {
          DiseaseBadge: true,
          InventoryWearableItemIcon: true,
          ShlagemonType: true,
          UiProgressBar: true,
        },
        directives: {
          tooltip: () => {},
        },
      },
    })

    await wrapper.find('.info-dot').trigger('click')
    expect(spy).toHaveBeenCalledWith(mon, expect.objectContaining({ own: false }))
  })
})
