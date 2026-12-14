import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useZoneStepper } from '../src/composables/useZoneStepper'
import { carapouffe } from '../src/data/shlagemons/carapouffe'
import { useAccessibilityStore } from '../src/stores/accessibility'
import { useLaboratoryStore } from '../src/stores/laboratory'
import { useShlagedexStore } from '../src/stores/shlagedex'
import { useZoneStore } from '../src/stores/zone'
import { useZoneProgressStore } from '../src/stores/zoneProgress'

function setup() {
  setActivePinia(createPinia())
  const dex = useShlagedexStore()
  const progress = useZoneProgressStore()
  const zone = useZoneStore()
  useAccessibilityStore().zoneTravelMode = 'off'
  const mon = dex.createShlagemon(carapouffe)
  mon.lvl = 40
  dex.highestLevel = 40
  progress.defeatKing('plaine-kekette')
  progress.defeatKing('bois-de-bouffon')
  return {
    zone,
    stepper: useZoneStepper(),
  }
}

describe('zone stepper and villages', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('arrows only walk the wild zones, then the village hangs off its zone', async () => {
    const { zone, stepper } = setup()
    zone.setZone('bois-de-bouffon')
    expect(stepper.prev.value?.id).toBe('plaine-kekette')
    expect(stepper.next.value?.type).toBe('sauvage')
    expect(stepper.village.value?.id).toBe('village-veaux-du-gland')
  })

  it('has no village button in a village, and arrows start from its wild zone', () => {
    const { zone, stepper } = setup()
    zone.setZone('village-veaux-du-gland')
    expect(stepper.village.value).toBeNull()
    expect(stepper.prev.value?.id).toBe('plaine-kekette')
  })
})

describe('crater villages', () => {
  it('lists the citadel, and the laboratory only once unlocked', () => {
    const { zone, stepper } = setup()
    const dex = useShlagedexStore()
    dex.highestLevel = 100
    zone.zones.filter(z => z.type === 'sauvage').forEach(z => useZoneProgressStore().defeatKing(z.id))
    zone.setZone('cratere-des-legends')
    const ids = () => stepper.villages.value.map(v => v.id)
    expect(ids()).toContain('village-giga-schlag')
    expect(ids()).not.toContain('laboratory')
    useLaboratoryStore().unlock()
    expect(ids()).toContain('laboratory')
    zone.setZone('laboratory')
    // sibling reachable straight from the laboratory
    expect(ids()).toContain('village-giga-schlag')
  })
})
