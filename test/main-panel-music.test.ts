import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { useAudioStore } from '../src/stores/audio'
import { useMainPanelStore } from '../src/stores/mainPanel'
import { useUIStore } from '../src/stores/ui'
import { useZoneStore } from '../src/stores/zone'
import { useZoneTravelStore } from '../src/stores/zoneTravel'

/** Ensure POI panels trigger their dedicated background music. */
describe('main panel music', () => {
  it.each([
    ['showShop', '/audio/musics/shop.ogg'],
    ['showPoulailler', '/audio/musics/poulailler.ogg'],
    ['showDojo', '/audio/musics/dojo.ogg'],
    ['showBreeding', '/audio/musics/breeding.ogg'],
  ] as const)('plays %s track', async (method, track) => {
    setActivePinia(createPinia())
    const panel = useMainPanelStore()
    useUIStore()
    const audio = useAudioStore()
    const spy = vi.spyOn(audio, 'fadeToMusic')
    ;(panel[method] as () => void)()
    await nextTick()
    expect(spy).toHaveBeenCalledWith(track)
  })

  it('leaving the laboratory ends on the zone track, not the lab one', async () => {
    setActivePinia(createPinia())
    const panel = useMainPanelStore()
    useUIStore()
    const audio = useAudioStore()
    const spy = vi.spyOn(audio, 'fadeToMusic')
    panel.showLaboratory()
    await nextTick()
    expect(spy).toHaveBeenLastCalledWith('/audio/musics/laboratory/space.ogg')
    panel.showBattle()
    await nextTick()
    const last = spy.mock.calls.at(-1)![0]
    expect(last).not.toContain('laboratory')
  })
})

describe('zone music during travel', () => {
  it('waits for the arrival before playing the new zone music', async () => {
    setActivePinia(createPinia())
    const travel = useZoneTravelStore()
    const zone = useZoneStore()
    useUIStore()
    const audio = useAudioStore()
    const fade = vi.spyOn(audio, 'fadeToMusic')
    const out = vi.spyOn(audio, 'fadeOutMusic')
    await nextTick()
    fade.mockClear()
    travel.step(zone.currentId, zone.currentId)
    await nextTick()
    expect(out).toHaveBeenCalled()
    expect(fade).not.toHaveBeenCalled()
    travel.reset()
    await nextTick()
    expect(fade).toHaveBeenCalled()
  })
})

describe('stopping the music', () => {
  it('leaves nothing playing, even in the middle of a crossfade', () => {
    setActivePinia(createPinia())
    const audio = useAudioStore()
    audio.fadeToMusic('/audio/musics/shop.ogg')
    audio.fadeToMusic('/audio/musics/dojo.ogg')
    audio.stopMusic()
    expect(audio.currentTrack()).toBeUndefined()
  })
})
