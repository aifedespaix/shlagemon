import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fachRepel } from '~/data/items/fachRepel'
import { useAmbushStore } from '~/stores/ambush'
import { useAnomalyStore } from '~/stores/anomaly'
import { useInventoryStore } from '~/stores/inventory'
import { REPEL_DURATION_MS } from '~/utils/ambush'

describe('ambush store', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('les répulsifs se cumulent', () => {
    const a = useAmbushStore()
    const t0 = 1_000_000
    a.activate(t0)
    a.activate(t0 + 1000)
    expect(a.remainingMs(t0 + 1000)).toBe(2 * REPEL_DURATION_MS - 1000)
    expect(a.isRepelled(t0 + 2 * REPEL_DURATION_MS)).toBe(false)
  })

  it('reste caché tant qu\'aucun répulsif n\'a été possédé', () => {
    const a = useAmbushStore()
    useAnomalyStore().activate()
    expect(a.visible).toBe(false)
    useInventoryStore().add(fachRepel.id, 1)
    expect(a.visible).toBe(true)
  })

  it('le renouvellement auto boit un répulsif quand l\'effet est fini', () => {
    useAnomalyStore().activate()
    const inv = useInventoryStore()
    inv.add(fachRepel.id, 2)
    const a = useAmbushStore()
    a.setAuto(true)
    expect(a.isRepelled()).toBe(true)
    expect(inv.items[fachRepel.id]).toBe(1)
  })
})
