import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { SURCHARGE_COOLDOWN_MS } from '~/utils/autoShooter'

describe('autoShooter store', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('un raté du tireur laisse la chaîne intacte, un raté manuel la divise', () => {
    const s = useAutoShooterStore()
    s.levels = {
      cadence: 0,
      precision: 0,
      density: 0,
      chain: 10,
      crit: 0,
    }
    s.chain = 2
    s.rollBomb(() => 0.99)
    expect(s.chain).toBe(2)
    s.manualMiss()
    expect(s.chain).toBe(1)
  })

  it('la recharge de la surcharge est gelée pendant un dialogue', () => {
    const s = useAutoShooterStore()
    s.surchargeReadyAt = 1_000_000 + SURCHARGE_COOLDOWN_MS
    s.pauseClock(1_000_000 + 60_000)
    s.resumeClock(1_000_000 + 360_000)
    expect(s.surchargeReadyAt).toBe(1_000_000 + SURCHARGE_COOLDOWN_MS + 300_000)
  })

  it('donne chaque boîte de palier une seule fois', () => {
    const s = useAutoShooterStore()
    const boxes = useLootBoxStore()
    const before = boxes.pending.length
    s.levels = {
      cadence: 10,
      precision: 10,
      density: 10,
      chain: 9,
      crit: 0,
    }
    s.claimBoxes()
    s.claimBoxes()
    expect(boxes.pending.length - before).toBe(1)
    useGameStore().addShlagpur(1_000_000)
    s.buy('crit')
    expect(boxes.pending.length - before).toBe(2)
    expect(s.surchargeUnlocked).toBe(true)
  })
})
