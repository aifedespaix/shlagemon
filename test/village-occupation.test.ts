import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useVillageOccupation } from '~/composables/useVillageOccupation'
import { VF_MISSIONS, VF_YARDS, vfWildZone, vfYard } from '~/data/villageF'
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

describe('les villages retombent', () => {
  beforeEach(() => setActivePinia(createPinia()))
  const day = (n: number) => new Date(2027, 0, n, 12).getTime()

  it('un par jour, même jeu fermé, et le raid suffit à reprendre', () => {
    useAnomalyStore().activate()
    const vf = useVillageFStore()
    for (const { id } of VF_MISSIONS)
      vf.winRaid(id, 2)
    expect(vf.relapse(day(1))).toEqual([])
    expect(vf.relapse(day(1))).toEqual([])
    const back = vf.relapse(day(6))
    expect(back).toHaveLength(5)
    expect(new Set(back).size).toBe(5)
    expect(vf.freedCount).toBe(2)
    expect(vf.allFreed).toBe(true)
    expect(vf.ready(back[0])).toBe(true)
    vf.winRaid(back[0], 1)
    expect(vf.free(back[0])).toBe(true)
    expect(vf.raid[back[0]]).toBe(2)
    expect(vf.falls[back[0]]).toBe(1)
  })

  it('coupe le bonus pendant l’occupation et garde une cour gagnable', { timeout: 60_000 }, () => {
    useAnomalyStore().activate()
    const vf = useVillageFStore()
    vf.winRaid('clito', 1)
    vf.relapse(day(1))
    vf.relapse(day(2))
    expect(liberationFactor('dojo')).toBe(1)
    for (const { id } of VF_MISSIONS) {
      for (let falls = 1; falls <= 10; falls++) {
        const { level, seed } = vfYard(id, falls)
        expect(generate(level, seed), `${id} ${falls}`).toBeTruthy()
      }
    }
  })
})

describe('l’entraînement', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('ne libère rien et ne garde que le meilleur score', () => {
    const vf = useVillageFStore()
    vf.practice = true
    vf.captureRadio('paume', 2)
    vf.winTags('paume', 3)
    vf.winCustoms('paume', 2)
    vf.winRaid('paume', 3)
    vf.winRaid('paume', 1)
    expect([
      vf.radio.paume,
      vf.tags.paume,
      vf.customs.paume,
      vf.raid.paume,
    ]).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ])
    expect(vf.practiceBest).toEqual({
      radio: 2,
      wall: 3,
      douane: 2,
      raid: 3,
    })
    vf.practice = false
    vf.winRaid('paume', 1)
    expect(vf.raid.paume).toBe(1)
  })
})
