import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useVillageOccupation } from '~/composables/useVillageOccupation'
import { VF_MISSIONS, VF_YARDS, vfWildZone } from '~/data/villageF'
import { occupations } from '~/data/villageOccupation'
import { zonesData } from '~/data/zones'
import { useAnomalyStore } from '~/stores/anomaly'
import { useVillageFStore } from '~/stores/villageF'
import { useZoneStore } from '~/stores/zone'
import { liberationFactor } from '~/utils/liberation'
import { generate } from '~/utils/villageF/raid/level'

describe('village occupé', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('ne montre rien avant l’anomalie', () => {
    useZoneStore().setZone('village-paume')
    const village = useVillageOccupation()
    expect(village.occupation.value).toBeUndefined()
    expect(village.priceOf({ price: 100 })).toBe(100)
  })

  it('est occupé pendant l’anomalie, puis libéré par le raid avec une remise', () => {
    useAnomalyStore().activate()
    useZoneStore().setZone('village-paume')
    const village = useVillageOccupation()
    expect(village.occupation.value?.chief.id).toBe('jordan-bavardella')
    useVillageFStore().winRaid('paume', 2)
    expect(village.occupation.value).toBeUndefined()
    expect(village.priceOf({ price: 100 })).toBe(80)
    expect(village.priceOf({ price: 100, currency: 'shlagpur' })).toBe(100)
  })
})

describe('les sept villages', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('a une occupation, une récompense différente et une cour gagnable pour chacun', () => {
    expect(VF_MISSIONS).toHaveLength(7)
    expect(VF_MISSIONS.every(m => occupations[m.village]?.mission === m.id)).toBe(true)
    expect(new Set(Object.values(occupations).map(o => o.reward)).size).toBe(7)
    for (const { id } of VF_MISSIONS) {
      const { level, seed } = VF_YARDS[id]
      for (const extra of [-3, 0, 3])
        expect(generate(level, seed, extra), `${id} ${extra}`).toBeTruthy()
    }
  })

  it('donne les étapes propres au village, dans l’ordre', () => {
    const vf = useVillageFStore()
    expect(vf.missing('clito')).toBe('radio')
    vf.captureRadio('clito', 1)
    expect(vf.missing('clito')).toBe('ground')
    for (let i = 0; i < 5; i++)
      vf.trackCapture(vfWildZone('clito', zonesData))
    expect(vf.missing('clito')).toBe('wall')
    vf.winTags('clito', 3)
    expect(vf.ready('clito')).toBe(true)
  })

  it('applique le bonus une fois le village libéré', () => {
    expect(liberationFactor('dojo')).toBe(1)
    useVillageFStore().winRaid('clito', 1)
    expect(liberationFactor('dojo')).toBe(0.75)
  })
})
