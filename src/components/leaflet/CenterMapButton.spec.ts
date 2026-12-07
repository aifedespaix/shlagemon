import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import CenterMapButton from './CenterMapButton.vue'

function fakeMap(lat: number, lng: number) {
  return {
    getCenter: () => ({ lat, lng }),
    on: vi.fn(),
    off: vi.fn(),
    panTo: vi.fn(),
  }
}

const global = {
  mocks: {
    t: (k: string) => k,
  },
}

describe('leaflet CenterMapButton', () => {
  it('reste présent mais désactivé quand la carte est centrée', () => {
    const map = fakeMap(10, 10)
    const w = mount(CenterMapButton, {
      props: {
        map: map as any,
        getTarget: () => ({ lat: 10, lng: 10 }),
      },
      global,
    })
    const btn = w.get('button')
    expect(btn.attributes('disabled')).toBeDefined()
    expect(btn.attributes('aria-label')).toBeTruthy()
  })

  it('devient actif et recentre quand la carte est décalée', async () => {
    const map = fakeMap(50, 50)
    const w = mount(CenterMapButton, {
      props: {
        map: map as any,
        getTarget: () => ({ lat: 10, lng: 10 }),
      },
      global,
    })
    const btn = w.get('button')
    expect(btn.attributes('disabled')).toBeUndefined()
    await btn.trigger('click')
    expect(map.panTo).toHaveBeenCalledWith([10, 10])
  })
})
