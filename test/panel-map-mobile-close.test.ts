/* eslint-disable import/first */
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick } from 'vue'
import { useLayoutStore } from '../src/stores/layout'
import { useMobileTabStore } from '../src/stores/mobileTab'
import { useZoneStore } from '../src/stores/zone'

vi.mock('../src/components/leaflet/map.vue', () => ({
  default: defineComponent({
    name: 'LeafletMapMock',
    emits: ['select'],
    setup(_, { expose }) {
      expose({
        selectZone() {},
        centerOn() {},
      })
      return () => h('div')
    },
  }),
}))

import PanelMap from '../src/components/panel/Map.vue'

function mockMobile() {
  const original = window.matchMedia
  window.matchMedia = vi.fn().mockImplementation(() => ({
    matches: true,
    media: '',
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as any
  return () => {
    window.matchMedia = original
  }
}

describe('panel map: a long trip', () => {
  it.each(['village', 'sauvage'] as const)('closes itself once a %s zone is chosen', async (type) => {
    const restore = mockMobile()
    const wrapper = mount(PanelMap)

    const zone = useZoneStore()
    const mobileTab = useMobileTabStore()
    useLayoutStore()
    mobileTab.set('zones')

    const target = zone.zones.find(z => z.type === type && z.id !== zone.currentZoneId)!
    wrapper.findComponent({ name: 'LeafletMapMock' }).vm.$emit('select', target.id)
    await nextTick()

    expect(zone.currentZoneId).toBe(target.id)
    expect(mobileTab.current).toBe('game')

    wrapper.unmount()
    restore()
  })
})

describe('panel map: closing without travelling', () => {
  it('tapping the current zone just closes the map', async () => {
    const restore = mockMobile()
    const wrapper = mount(PanelMap)
    const zone = useZoneStore()
    const mobileTab = useMobileTabStore()
    useLayoutStore()
    mobileTab.set('zones')
    const before = zone.currentZoneId

    wrapper.findComponent({ name: 'LeafletMapMock' }).vm.$emit('select', before)
    await nextTick()

    expect(zone.currentZoneId).toBe(before)
    expect(mobileTab.current).toBe('game')
    wrapper.unmount()
    restore()
  })
})
