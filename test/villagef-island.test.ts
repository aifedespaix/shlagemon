import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { VF_BOTTLE_WINS, VF_YARDS } from '../src/data/villageF'
import { useAnomalyStore } from '../src/stores/anomaly'
import { useVillageFStore } from '../src/stores/villageF'
import { generate } from '../src/utils/villageF/raid/level'

describe('découverte du Village F', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('ne repêche la bouteille qu’une fois l’anomalie là, et pas au-delà du compte', () => {
    const vf = useVillageFStore()
    vf.trackWin('plaine-kekette')
    expect(vf.bottle).toBe(0)
    useAnomalyStore().active = true
    for (let i = 0; i < VF_BOTTLE_WINS + 5; i++)
      vf.trackWin('plaine-kekette')
    expect(vf.bottle).toBe(VF_BOTTLE_WINS)
    expect(vf.found).toBe(false)
  })

  it('garde la même cour quoi que fasse la douane', () => {
    for (const { level, seed } of Object.values(VF_YARDS)) {
      const base = generate(level, seed)!
      for (let extra = -3; extra <= 3; extra++) {
        const yard = generate(level, seed, extra)!
        expect([yard.walls, yard.crates, yard.exit]).toEqual([base.walls, base.crates, base.exit])
      }
    }
  })

  it('considère l’île connue pour une partie déjà passée par la radio', () => {
    const vf = useVillageFStore()
    vf.captureRadio('paume', 1)
    expect(vf.found).toBe(true)
    expect(vf.arrived).toBe(true)
  })
})
