import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { VF_ANCHOR } from '../src/data/villageF'
import { zonesData } from '../src/data/zones'
import { useAnomalyStore } from '../src/stores/anomaly'
import { useDialogStore } from '../src/stores/dialog'
import { useGameStateStore } from '../src/stores/gameState'
import { useMainPanelStore } from '../src/stores/mainPanel'
import { useShlagedexStore } from '../src/stores/shlagedex'
import { useVillageFStore } from '../src/stores/villageF'
import { useZoneStore } from '../src/stores/zone'
import { useZoneProgressStore } from '../src/stores/zoneProgress'
import { useZoneTravelStore } from '../src/stores/zoneTravel'

function onIsland() {
  // Aucun dialogue en attente : la carte (et donc la traversée) peut s'ouvrir.
  useDialogStore().done = new Proxy({}, {
    get: (_, key) => typeof key === 'string' && !key.startsWith('__'),
  })
  useGameStateStore().setHasPokemon(true)
  useShlagedexStore().highestLevel = 100
  const progress = useZoneProgressStore()
  zonesData.filter(z => z.type === 'sauvage').forEach(z => progress.defeatKing(z.id))
  useAnomalyStore().active = true
  const vf = useVillageFStore()
  vf.signal = true
  vf.landed = true
  const panel = useMainPanelStore()
  panel.showVillageF()
  useZoneTravelStore().reset()
  return panel
}

describe('village F relié au Pâturage Crado', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
  })

  it('on repart de l’île en bateau jusqu’au Pâturage', () => {
    const panel = onIsland()
    panel.leaveVillageF()
    expect(panel.current).toBe('battle')
    expect(useZoneStore().currentId).toBe(VF_ANCHOR)
    expect(useZoneTravelStore().route).toEqual(['village-f', VF_ANCHOR])
  })

  it('ne bouge rien quand on n’est pas sur l’île', () => {
    const zone = useZoneStore()
    const before = zone.currentId
    useMainPanelStore().leaveVillageF()
    expect(zone.currentId).toBe(before)
    expect(useZoneTravelStore().active).toBe(false)
  })
})
