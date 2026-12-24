import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import FestivalHost from '~/components/festival/Host.vue'
import { useFestivalStore } from '~/stores/festival'
import { useWeatherStore } from '~/stores/weather'

describe('décor de fête', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('n\'est pas recréé quand l\'horloge de la fête avance', async () => {
    const store = useFestivalStore()
    store.forced = 'noel'
    // Un moment sans neige ni pluie, sinon le décor laisse faire la météo.
    const weather = useWeatherStore()
    for (let i = 1; weather.id === 'snow' || weather.id === 'rain'; i++)
      weather.now = Date.now() + i * 3 * 3_600_000
    const wrapper = mount(FestivalHost, {
      global: {
        stubs: { WeatherSnowfall: true },
      },
    })
    await vi.waitFor(async () => {
      await flushPromises()
      expect(wrapper.find('[data-test="noel-snow"]').exists()).toBe(true)
    })
    const snow = wrapper.find('[data-test="noel-snow"]').element

    // La fête relit l'heure toutes les minutes : la neige doit rester la même.
    store.now += 60_000
    await flushPromises()

    expect(wrapper.find('[data-test="noel-snow"]').element).toBe(snow)
  })
})
