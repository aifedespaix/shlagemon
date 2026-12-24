import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { createI18n } from 'vue-i18n'
import FightKingButton from '../src/components/battle/FightKingButton.vue'
import UiButton from '../src/components/ui/Button.vue'
import { useMainPanelStore } from '../src/stores/mainPanel'
import { useZoneStore } from '../src/stores/zone'
import { useZoneProgressStore } from '../src/stores/zoneProgress'

function setup(zoneId: string) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const zone = useZoneStore()
  const progress = useZoneProgressStore()
  zone.setZone(zoneId as never)
  const i18n = createI18n({
    legacy: false,
    locale: 'en',
    missingWarn: false,
    fallbackWarn: false,
    messages: { en: {} },
  })
  const wrapper = mount(FightKingButton, {
    global: {
      plugins: [pinia, i18n],
      components: { UiButton },
      directives: { tooltip: {} },
    },
  })
  return { wrapper, progress, zone }
}

describe('fightKingButton', () => {
  let zoneId = ''
  beforeEach(() => {
    const zone = useZoneStore(createPinia())
    zoneId = zone.zones.find(z => z.type === 'sauvage' && zone.getKing(z.id as never))!.id
  })

  it('shows a locked, focusable button that does not start the fight', async () => {
    const { wrapper } = setup(zoneId)
    const btn = wrapper.find('button')
    expect(btn.attributes('aria-disabled')).toBe('true')
    expect(btn.attributes('disabled')).toBeUndefined()
    await btn.trigger('click')
    expect(useMainPanelStore().current).not.toBe('trainerBattle')
  })

  it('starts the king fight when ready', async () => {
    const { wrapper, progress } = setup(zoneId)
    for (let i = 0; i < progress.fightsBeforeKing; i++)
      progress.addWin(zoneId)
    await wrapper.vm.$nextTick()
    const btn = wrapper.find('button')
    expect(btn.attributes('aria-disabled')).toBeUndefined()
    await btn.trigger('click')
    expect(useMainPanelStore().current).toBe('trainerBattle')
  })

  it('offers a rematch once the king is defeated', async () => {
    const { wrapper, progress } = setup(zoneId)
    progress.defeatKing(zoneId)
    await wrapper.vm.$nextTick()
    const btn = wrapper.find('button.king-tab')
    expect(btn.exists()).toBe(true)
    await btn.trigger('click')
    expect(useMainPanelStore().current).toBe('trainerBattle')
  })

  it('renders nothing when the zone has no king', () => {
    const { wrapper } = setup('plaine-kekette')
    const zone = useZoneStore()
    if (!zone.getKing('plaine-kekette' as never))
      expect(wrapper.find('.king-slot').exists()).toBe(false)
  })
})
