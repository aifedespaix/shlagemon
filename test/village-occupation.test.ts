import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useVillageOccupation } from '~/composables/useVillageOccupation'
import { useAnomalyStore } from '~/stores/anomaly'
import { useVillageFStore } from '~/stores/villageF'
import { useZoneStore } from '~/stores/zone'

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
    expect(village.occupation.value?.keeper.id).toBe('jordan-bavardella')
    useVillageFStore().winRaid('paume', 2)
    expect(village.occupation.value).toBeUndefined()
    expect(village.priceOf({ price: 100 })).toBe(80)
    expect(village.priceOf({ price: 100, currency: 'shlagpur' })).toBe(100)
  })
})
