import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, nextTick } from 'vue'
import DialogBox from '../src/components/dialog/Box.vue'
import VillageF from '../src/components/panel/VillageF.vue'
import { useQuests } from '../src/composables/useQuests'
import { profMerdant } from '../src/data/characters/prof-merdant'
import { getVillageTrack } from '../src/data/music'
import { SOUND_CATEGORIES, SYNTH_SFX_CATEGORY } from '../src/data/soundCategories'
import { VF_POSITION } from '../src/data/villageF'
import { zonesData } from '../src/data/zones'
import { useAnomalyStore } from '../src/stores/anomaly'
import { useAppStore } from '../src/stores/app'
import { useAudioStore } from '../src/stores/audio'
import { useBackNavigationStore } from '../src/stores/backNavigation'
import { useMainPanelStore } from '../src/stores/mainPanel'
import { useUIStore } from '../src/stores/ui'
import { useVillageFStore } from '../src/stores/villageF'
import { useZoneStore } from '../src/stores/zone'
import { resolveBack } from '../src/utils/backNavigation'
import { VF_SFX_KINDS } from '../src/utils/villageF/sfx'
import { crossing, SEA_MS, travelParts } from '../src/utils/zoneTravel'

function openIsland() {
  useAnomalyStore().active = true
  const vf = useVillageFStore()
  vf.signal = true
  vf.landed = true
  vf.sailed = true
  const panel = useMainPanelStore()
  panel.showVillageF()
  return panel
}

describe('village F : sons et parcours', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('range chaque bruitage dans une catégorie', () => {
    for (const kind of VF_SFX_KINDS)
      expect(SOUND_CATEGORIES).toContain(SYNTH_SFX_CATEGORY[kind])
  })

  it('rend la musique de l’île quand un dialogue s’y ferme', async () => {
    useAppStore().outOfGame = false
    useUIStore()
    const audio = useAudioStore()
    openIsland()
    await nextTick()
    const island = getVillageTrack('village-f')
    expect(audio.currentTrack()).toBe(island)
    const box = mount(DialogBox, {
      shallow: true,
      props: {
        character: profMerdant,
        dialogTree: [
          { id: 'a', text: 'a', responses: [] },
        ],
      },
    })
    expect(audio.currentTrack()).not.toBe(island)
    box.unmount()
    expect(audio.currentTrack()).toBe(island)
  })

  it('« Y aller » quitte l’île même quand on est déjà dans la bonne zone', async () => {
    const panel = openIsland()
    useQuests().go({ kind: 'zone', zone: useZoneStore().currentId as never })
    await vi.waitFor(() => expect(panel.current).toBe('battle'))
  })

  it('ne propose pas de quitter le jeu depuis la plage', async () => {
    useAnomalyStore().active = true
    useMainPanelStore().showVillageF()
    mount(VillageF, { shallow: true })
    await nextTick()
    const action = resolveBack({
      modalOpen: false,
      storyDialog: false,
      mapOpen: false,
      sheetOpen: false,
      expandedTool: false,
      layer: !!useBackNavigationStore().top,
      activity: null,
      arenaFighting: false,
      scene: 'villageF',
      inVillage: false,
      traveling: false,
    })
    expect(action).toBe('layer')
  })

  it.each([
    [true, 'villageF'],
    [false, 'battle'],
  ])('recharge sur l’île seulement si elle est connue (%s)', (signal, expected) => {
    const pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    createApp({}).use(pinia)
    setActivePinia(pinia)
    localStorage.setItem('mainPanel', JSON.stringify({ current: 'villageF' }))
    localStorage.setItem('villageF', JSON.stringify({ signal }))
    useAnomalyStore().active = true
    expect(useMainPanelStore().current).toBe(expected)
  })

  it('passe autant de temps en mer d’où qu’on parte', () => {
    const savages = zonesData.filter(z => z.type === 'sauvage' && z.position)
    const far = (z: typeof savages[number]) => Math.hypot(z.position.lat - VF_POSITION[0], z.position.lng - VF_POSITION[1])
    const port = [...savages].sort((a, b) => far(a) - far(b))[0]
    for (const from of savages) {
      const trip = crossing([
        ...travelParts(from, port, savages),
        {
          kind: 'sea',
          points: [
            [port.position.lat, port.position.lng],
            [...VF_POSITION],
          ],
        },
      ], 1)
      expect(trip.ms - SEA_MS).toBeLessThanOrEqual(1800)
      const samples = Array.from({ length: 100 }, (_, i) => trip.at(trip.ms * i / 100))
      const atSea = samples.filter(s => s.part.kind === 'sea').length / 100 * trip.ms
      expect(atSea).toBeGreaterThanOrEqual(4000)
      for (let i = 1; i < samples.length; i++)
        expect(samples[i].f).toBeGreaterThanOrEqual(samples[i - 1].f)
      expect(trip.at(trip.ms).f).toBeCloseTo(1)
    }
  })
})
