import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import BattleMain from '../src/components/battle/Main.vue'
import { carapouffe } from '../src/data/shlagemons/carapouffe'
import { useShlagedexStore } from '../src/stores/shlagedex'
import { useZoneStore } from '../src/stores/zone'
import { useZoneProgressStore } from '../src/stores/zoneProgress'
import { useZoneTravelStore } from '../src/stores/zoneTravel'

function setup() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const dex = useShlagedexStore()
  dex.setActiveShlagemon(dex.createShlagemon(carapouffe))
  const zone = useZoneStore()
  zone.setZone('plaine-kekette')
  const wrapper = mount(BattleMain, {
    global: {
      plugins: [pinia],
      stubs: ['ProgressBar', 'ImageByBackground', 'ShlagemonType'],
    },
  })
  return {
    wrapper,
    zone,
    travel: useZoneTravelStore(),
    progress: useZoneProgressStore(),
  }
}

describe('zone travel', () => {
  it('waits for the arrival before the encounter', async () => {
    const { wrapper, zone, travel, progress } = setup()
    await flushPromises()

    zone.setZone('bois-de-bouffon')
    travel.step('plaine-kekette', 'bois-de-bouffon')
    await flushPromises()
    expect(progress.getEncounterCount('bois-de-bouffon')).toBe(0)
    expect(wrapper.find('.card-player').exists()).toBe(false)

    travel.reset()
    await flushPromises()
    expect(progress.getEncounterCount('bois-de-bouffon')).toBe(1)
    expect(wrapper.find('.card-player').exists()).toBe(true)
    wrapper.unmount()
  })

  it('drops the pending encounter when the scene is closed on the way', async () => {
    const { wrapper, zone, travel, progress } = setup()
    await flushPromises()

    zone.setZone('bois-de-bouffon')
    travel.step('plaine-kekette', 'bois-de-bouffon')
    await flushPromises()
    wrapper.unmount()
    travel.reset()
    await flushPromises()
    expect(progress.getEncounterCount('bois-de-bouffon')).toBe(0)
  })
})
